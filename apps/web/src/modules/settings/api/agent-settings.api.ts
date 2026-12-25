import type { AgentSettingsView, UpdateAgentSettingsInput } from "@runelay/shared";
import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export const AGENT_ITEMS_VISIBILITIES = ["private", "shared"] as const;

export const agentSettingsQuery = queryOptions({
  queryKey: ["settings", "agents"],
  queryFn: () => api.get<AgentSettingsView>("/settings/agents"),
});

export const updateAgentSettings = (input: UpdateAgentSettingsInput) =>
  api.patch<AgentSettingsView>("/settings/agents", input);
