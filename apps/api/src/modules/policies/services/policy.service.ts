import {
  type CreatePolicyInput,
  fail,
  ok,
  type PolicyCondition,
  type PolicyView,
  type Result,
  type UpdatePolicyInput,
} from "@runelay/shared";
import {
  deletePolicyRow,
  findPolicyRow,
  insertPolicy,
  listPolicyRows,
  updatePolicyRow,
} from "@/modules/policies/repositories/policy.repository";
import type { PolicyRow } from "@/modules/policies/types/policy.types";

const policyNotFound = () => fail("POLICY_NOT_FOUND");

export const toPolicyView = ({ conditions, enabled, ...row }: PolicyRow): PolicyView => ({
  ...row,
  conditions: JSON.parse(conditions) as PolicyCondition[],
  enabled: enabled === 1,
});

const listViews = (organizationId: string, onlyEnabled: boolean): Result<PolicyView[]> => {
  const rows = listPolicyRows(organizationId, onlyEnabled);
  return rows.error ? rows : ok(rows.data.map(toPolicyView));
};

export const listPolicies = (organizationId: string) => listViews(organizationId, false);

export const listActivePolicies = (organizationId: string) => listViews(organizationId, true);

const viewOf = (organizationId: string, id: string): Result<PolicyView> => {
  const row = findPolicyRow(organizationId, id);
  if (row.error) return row;
  return row.data ? ok(toPolicyView(row.data)) : policyNotFound();
};

export const getPolicy = viewOf;

export const createPolicy = (
  organizationId: string,
  input: CreatePolicyInput,
  createdBy: string | null,
): Result<PolicyView> => {
  const id = crypto.randomUUID();
  const inserted = insertPolicy(organizationId, id, input, createdBy);
  return inserted.error ? inserted : viewOf(organizationId, id);
};

export const updatePolicy = (organizationId: string, id: string, input: UpdatePolicyInput): Result<PolicyView> => {
  const updated = updatePolicyRow(organizationId, id, input);
  if (updated.error) return updated;
  return updated.data ? viewOf(organizationId, id) : policyNotFound();
};

export const deletePolicy = (organizationId: string, id: string): Result<null> => {
  const deleted = deletePolicyRow(organizationId, id);
  if (deleted.error) return deleted;
  return deleted.data ? ok(null) : policyNotFound();
};
