import type { z } from "zod";
import type { Visibility } from "../visibility/visibility.types";
import type { updateAgentSettingsSchema } from "./agent-settings.schema";

export type UpdateAgentSettingsInput = z.infer<typeof updateAgentSettingsSchema>;

export interface AgentSettingsView {
  agentItemsVisibility: Visibility;
  agentGovernance: boolean;
  canManageGovernance: boolean;
}
