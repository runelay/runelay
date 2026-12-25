import { attemptSync, type Result, type UpdateAgentSettingsInput, type Visibility } from "@runelay/shared";
import { db } from "@/db/connection";
import type { AgentItemsTable } from "@/modules/agent-settings/types/agent-settings.types";
import { visibilityColumn } from "@/shared/utils/visibility";

export const findAgentItemsVisibility = (organizationId: string, userId: string): Result<Visibility> =>
  attemptSync(
    () =>
      db
        .query<{ visibility: Visibility }, [string, string]>(
          `SELECT items_visibility AS visibility FROM member_agent_settings
           WHERE organization_id = ? AND user_id = ?`,
        )
        .get(organizationId, userId)?.visibility ?? "private",
    "STORAGE_FAILED",
  );

export const findAgentGovernance = (organizationId: string): Result<boolean> =>
  attemptSync(
    () =>
      db
        .query<{ governance: 0 | 1 }, [string]>(
          "SELECT governance FROM organization_agent_settings WHERE organization_id = ?",
        )
        .get(organizationId)?.governance === 1,
    "STORAGE_FAILED",
  );

export const saveAgentSettings = (
  organizationId: string,
  userId: string,
  { agentItemsVisibility, agentGovernance }: UpdateAgentSettingsInput,
): Result<null> =>
  attemptSync(
    db.transaction(() => {
      if (agentItemsVisibility !== undefined)
        db.query(
          "INSERT OR REPLACE INTO member_agent_settings (organization_id, user_id, items_visibility) VALUES (?, ?, ?)",
        ).run(organizationId, userId, agentItemsVisibility);
      if (agentGovernance !== undefined)
        db.query("INSERT OR REPLACE INTO organization_agent_settings (organization_id, governance) VALUES (?, ?)").run(
          organizationId,
          agentGovernance ? 1 : 0,
        );
      return null;
    }),
    "STORAGE_FAILED",
  );

export const findStoredVisibilities = (
  table: AgentItemsTable,
  organizationId: string,
  slugs: string[],
): Result<Map<string, Visibility>> =>
  attemptSync(
    () =>
      new Map(
        db
          .query<{ slug: string; visibility: Visibility }, [string, string]>(
            `SELECT t.slug, ${visibilityColumn("t")} FROM ${table} t
             WHERE t.organization_id = ? AND t.slug IN (SELECT value FROM json_each(?))`,
          )
          .all(organizationId, JSON.stringify(slugs))
          .map(({ slug, visibility }) => [slug, visibility]),
      ),
    "STORAGE_FAILED",
  );
