import { type AgentSettingsView, ok, type Result, type UpdateAgentSettingsInput } from "@runelay/shared";
import { AGENT_GOVERNANCE_FORBIDDEN_MESSAGE } from "@/modules/agent-settings/constants/agent-settings.constants";
import {
  findAgentGovernance,
  findAgentItemsVisibility,
  saveAgentSettings,
} from "@/modules/agent-settings/repositories/agent-settings.repository";
import { can, ensurePermission } from "@/modules/organizations/services/permission.service";
import { requireUnlock } from "@/modules/protection/services/unlock.service";
import type { SessionCaller } from "@/modules/protection/types/protection.types";

export const describeAgentSettings = (organizationId: string, userId: string): Result<AgentSettingsView> => {
  const visibility = findAgentItemsVisibility(organizationId, userId);
  if (visibility.error) return visibility;
  const governance = findAgentGovernance(organizationId);
  if (governance.error) return governance;
  const manages = can(organizationId, userId, "policies.manage");
  if (manages.error) return manages;
  return ok({
    agentItemsVisibility: visibility.data,
    agentGovernance: governance.data,
    canManageGovernance: manages.data,
  });
};

export const updateAgentSettings = (
  organizationId: string,
  caller: SessionCaller,
  input: UpdateAgentSettingsInput,
): Result<AgentSettingsView> => {
  if (input.agentGovernance !== undefined) {
    const allowed = ensurePermission(
      organizationId,
      caller.userId,
      "policies.manage",
      AGENT_GOVERNANCE_FORBIDDEN_MESSAGE,
    );
    if (allowed.error) return allowed;
  }
  const current = describeAgentSettings(organizationId, caller.userId);
  if (current.error) return current;
  const loosens =
    (input.agentItemsVisibility === "shared" && current.data.agentItemsVisibility !== "shared") ||
    (input.agentGovernance === true && !current.data.agentGovernance);
  if (loosens) {
    const unlocked = requireUnlock(caller);
    if (unlocked.error) return unlocked;
  }
  const saved = saveAgentSettings(organizationId, caller.userId, input);
  return saved.error ? saved : describeAgentSettings(organizationId, caller.userId);
};
