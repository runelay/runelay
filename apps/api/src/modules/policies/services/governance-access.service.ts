import { fail } from "@runelay/shared";
import { findAgentGovernance } from "@/modules/agent-settings/repositories/agent-settings.repository";
import { ensurePermission } from "@/modules/organizations/services/permission.service";
import type { GovernanceAccess } from "@/modules/policies/types/policy.types";

export const ensureGovernance = (
  organizationId: string,
  viewerId: string | null,
  viaAgent: boolean,
  { permission, agentPermission, agentMessage }: GovernanceAccess,
) => {
  if (viaAgent) {
    const enabled = findAgentGovernance(organizationId);
    if (enabled.error) return enabled;
    if (!enabled.data) return fail("AGENT_GOVERNANCE_DISABLED");
  }
  const allowed = ensurePermission(organizationId, viewerId, permission);
  if (allowed.error || !viaAgent) return allowed;
  return ensurePermission(organizationId, viewerId, agentPermission, agentMessage);
};
