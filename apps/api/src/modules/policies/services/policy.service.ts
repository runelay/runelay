import {
  type CreatePolicyInput,
  fail,
  ok,
  type PolicyCondition,
  type PolicyView,
  type Result,
  type UpdatePolicyInput,
} from "@runelay/shared";
import { transact } from "@/db/transact";
import { permissionsOf } from "@/modules/organizations/services/permission.service";
import {
  countPolicyMembers,
  deletePolicyRow,
  findPolicyRow,
  insertPolicy,
  listPolicyRows,
  updatePolicyRow,
} from "@/modules/policies/repositories/policy.repository";
import type { PolicyRow } from "@/modules/policies/types/policy.types";

const policyNotFound = () => fail("POLICY_NOT_FOUND");

const targetAccess = (organizationId: string, viewerId: string | null): Result<boolean> => {
  const permissions = permissionsOf(organizationId, viewerId);
  if (permissions.error) return permissions;
  return ok(permissions.data.includes("policies.manage") && permissions.data.includes("members.manage"));
};

const toPolicyView = ({ conditions, enabled, memberIds, ...row }: PolicyRow, showMembers: boolean): PolicyView => ({
  ...row,
  memberIds: showMembers || memberIds === "[]" ? JSON.parse(memberIds) : null,
  conditions: JSON.parse(conditions) as PolicyCondition[],
  enabled: enabled === 1,
});

export const listPolicies = (organizationId: string, viewerId: string | null): Result<PolicyView[]> => {
  const access = targetAccess(organizationId, viewerId);
  if (access.error) return access;
  const rows = listPolicyRows(organizationId);
  return rows.error ? rows : ok(rows.data.map((row) => toPolicyView(row, access.data)));
};

export const listActivePolicies = (organizationId: string, viewerId: string | null): Result<PolicyView[]> => {
  const rows = listPolicyRows(organizationId, { viewerId });
  return rows.error ? rows : ok(rows.data.map((row) => toPolicyView(row, false)));
};

const savePolicy = (
  organizationId: string,
  id: string,
  viewerId: string | null,
  memberIds: string[] | undefined,
  write: () => Result<boolean | null>,
): Result<PolicyView> =>
  transact(() => {
    const access = targetAccess(organizationId, viewerId);
    if (access.error) return access;
    if (memberIds !== undefined) {
      if (!access.data) return fail("FORBIDDEN");
      if (memberIds.length) {
        const count = countPolicyMembers(organizationId, memberIds);
        if (count.error) return count;
        if (count.data !== memberIds.length) return fail("MEMBER_NOT_FOUND");
      }
    }
    const saved = write();
    if (saved.error) return saved;
    if (saved.data === false) return policyNotFound();
    const row = findPolicyRow(organizationId, id);
    if (row.error) return row;
    return row.data ? ok(toPolicyView(row.data, access.data)) : policyNotFound();
  });

export const createPolicy = (
  organizationId: string,
  input: CreatePolicyInput,
  createdBy: string | null,
): Result<PolicyView> => {
  const id = crypto.randomUUID();
  return savePolicy(organizationId, id, createdBy, input.memberIds, () =>
    insertPolicy(organizationId, id, input, createdBy),
  );
};

export const updatePolicy = (
  organizationId: string,
  id: string,
  input: UpdatePolicyInput,
  viewerId: string | null,
): Result<PolicyView> =>
  savePolicy(organizationId, id, viewerId, input.memberIds, () => updatePolicyRow(organizationId, id, input));

export const deletePolicy = (organizationId: string, id: string): Result<null> => {
  const deleted = deletePolicyRow(organizationId, id);
  if (deleted.error) return deleted;
  return deleted.data ? ok(null) : policyNotFound();
};
