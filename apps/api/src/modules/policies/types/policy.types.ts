import type { ApprovalStatus, ApprovalView, PolicyAction, TeamPermission } from "@runelay/shared";

export interface PolicyRow {
  id: string;
  name: string;
  source: string;
  tool: string;
  action: PolicyAction;
  conditions: string;
  memberIds: string;
  position: number;
  enabled: number;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalRow extends Omit<ApprovalView, "args"> {
  args: string;
  serviceQuestion: string | null;
  serviceOrigin: string | null;
}

export interface ApprovalKey {
  organizationId: string;
  source: string;
  tool: string;
  argsHash: string;
  requestedBy: string | null;
}

export interface NewApproval extends ApprovalKey {
  id: string;
  policyId: string;
  args: string;
  apiKeyId: string | null;
  expiresAt: string;
}

export interface ApprovalListFilter {
  status?: ApprovalStatus | "history";
  requestedBy: string | null;
  onlyOwn: boolean;
  cursor: number;
  limit: number;
}

export interface GovernanceAccess {
  permission: TeamPermission;
  agentPermission: TeamPermission;
  agentMessage: string;
}

export interface ApprovalDecider {
  userId: string;
  apiKeyId: string | null;
}
