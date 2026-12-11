import { ensurePermission } from "@/modules/organizations/services/permission.service";
import type { GovernanceAccess } from "@/modules/policies/types/policy.types";

export const ensureGovernance = (
  organizationId: string,
  viewerId: string | null,
  viaAgent: boolean,
  { permission, agentPermission, agentMessage }: GovernanceAccess,
) => {
  const allowed = ensurePermission(organizationId, viewerId, permission);
  if (allowed.error || !viaAgent) return allowed;
  return ensurePermission(organizationId, viewerId, agentPermission, agentMessage);
};
