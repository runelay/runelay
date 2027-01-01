import type { z } from "zod";
import type {
  APPROVAL_FILTERS,
  APPROVAL_STATUSES,
  createPolicySchema,
  denyApprovalSchema,
  jsonScalarSchema,
  listApprovalsSchema,
  POLICY_ACTIONS,
  POLICY_CONDITION_OPS,
  policyConditionSchema,
  updatePolicySchema,
} from "./policy.schema";

export type PolicyAction = (typeof POLICY_ACTIONS)[number];
export type PolicyConditionOp = (typeof POLICY_CONDITION_OPS)[number];
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];
export type ApprovalFilter = (typeof APPROVAL_FILTERS)[number];
export type JsonScalar = z.infer<typeof jsonScalarSchema>;
export type PolicyCondition = z.infer<typeof policyConditionSchema>;
export type CreatePolicyInput = z.infer<typeof createPolicySchema>;
export type UpdatePolicyInput = z.infer<typeof updatePolicySchema>;
export type ListApprovalsInput = z.infer<typeof listApprovalsSchema>;
export type DenyApprovalInput = z.infer<typeof denyApprovalSchema>;

export interface PolicyView {
  id: string;
  name: string;
  source: string;
  tool: string;
  action: PolicyAction;
  conditions: PolicyCondition[];
  memberIds: string[] | null;
  position: number;
  enabled: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalView {
  question?: string;
  id: string;
  policyId: string;
  policyName: string | null;
  source: string;
  sourceOrigin?: string;
  tool: string;
  args: unknown;
  argsHash: string;
  requestedBy: string | null;
  requesterName: string | null;
  requesterEmail: string | null;
  apiKeyId: string | null;
  apiKeyName: string | null;
  status: ApprovalStatus;
  decidedBy: string | null;
  deciderName: string | null;
  deciderApiKeyId: string | null;
  deciderApiKeyName: string | null;
  decidedAt: string | null;
  reason: string | null;
  previousDeniedAt?: string | null;
  expiresAt: string;
  createdAt: string;
}
