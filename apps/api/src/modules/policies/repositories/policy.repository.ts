import type { SQLQueryBindings } from "bun:sqlite";
import { attemptSync, type CreatePolicyInput, type Result, type UpdatePolicyInput } from "@runelay/shared";
import { db } from "@/db/connection";
import { POLICY_COLUMNS } from "@/modules/policies/constants/policy.constants";
import type { PolicyRow } from "@/modules/policies/types/policy.types";
import { SQL_NOW } from "@/shared/constants/sql.constants";

export const countPolicyMembers = (organizationId: string, ids: string[]) =>
  attemptSync(
    () =>
      db
        .query<{ total: number }, [string, string]>(
          "SELECT COUNT(*) AS total FROM member WHERE organizationId = ? AND id IN (SELECT value FROM json_each(?))",
        )
        .get(organizationId, JSON.stringify(ids))?.total,
    "STORAGE_FAILED",
  );

export const listPolicyRows = (organizationId: string, caller?: { viewerId: string | null }): Result<PolicyRow[]> =>
  attemptSync(
    () =>
      db
        .query<PolicyRow, [string, number, string | null]>(
          `SELECT ${POLICY_COLUMNS} FROM tool_policies WHERE organization_id = ?1
           AND (?2 = 0 OR (enabled = 1 AND (member_ids = '[]' OR EXISTS (
             SELECT 1 FROM member m WHERE m.organizationId = ?1 AND m.userId = ?3
               AND m.id IN (SELECT value FROM json_each(tool_policies.member_ids))
           ))))
           ORDER BY position, created_at, id`,
        )
        .all(organizationId, caller ? 1 : 0, caller?.viewerId ?? null),
    "STORAGE_FAILED",
  );

export const findPolicyRow = (organizationId: string, id: string): Result<PolicyRow | null> =>
  attemptSync(
    () =>
      db
        .query<PolicyRow, [string, string]>(
          `SELECT ${POLICY_COLUMNS} FROM tool_policies WHERE organization_id = ? AND id = ?`,
        )
        .get(organizationId, id),
    "STORAGE_FAILED",
  );

export const insertPolicy = (
  organizationId: string,
  id: string,
  input: CreatePolicyInput,
  createdBy: string | null,
): Result<null> =>
  attemptSync(() => {
    db.query<null, SQLQueryBindings[]>(
      `INSERT INTO tool_policies (organization_id, id, name, source, tool, action, conditions, position, enabled, created_by, member_ids)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7,
         COALESCE(?8, (SELECT COALESCE(MAX(position) + 1, 0) FROM tool_policies WHERE organization_id = ?1)), ?9, ?10, ?11)`,
    ).run(
      organizationId,
      id,
      input.name,
      input.source,
      input.tool,
      input.action,
      JSON.stringify(input.conditions),
      input.position ?? null,
      input.enabled ? 1 : 0,
      createdBy,
      JSON.stringify(input.memberIds ?? []),
    );
    return null;
  }, "STORAGE_FAILED");

export const updatePolicyRow = (organizationId: string, id: string, input: UpdatePolicyInput): Result<boolean> =>
  attemptSync(
    () =>
      db
        .query<null, SQLQueryBindings[]>(
          `UPDATE tool_policies SET name = COALESCE(?, name), source = COALESCE(?, source), tool = COALESCE(?, tool),
             action = COALESCE(?, action), conditions = COALESCE(?, conditions), position = COALESCE(?, position),
             enabled = COALESCE(?, enabled), member_ids = COALESCE(?, member_ids), updated_at = ${SQL_NOW}
           WHERE organization_id = ? AND id = ?`,
        )
        .run(
          input.name ?? null,
          input.source ?? null,
          input.tool ?? null,
          input.action ?? null,
          input.conditions ? JSON.stringify(input.conditions) : null,
          input.position ?? null,
          input.enabled === undefined ? null : input.enabled ? 1 : 0,
          input.memberIds === undefined ? null : JSON.stringify(input.memberIds),
          organizationId,
          id,
        ).changes > 0,
    "STORAGE_FAILED",
  );

export const deletePolicyRow = (organizationId: string, id: string): Result<boolean> =>
  attemptSync(
    () =>
      db.query("DELETE FROM tool_policies WHERE organization_id = ? AND id = ?").run(organizationId, id).changes > 0,
    "STORAGE_FAILED",
  );
