import type { ContextHitView, ToolView } from "@runelay/shared";
import { queryOptions } from "@tanstack/react-query";
import { ApiError, api } from "@/lib/api-client";

interface CommandResults {
  memories: ContextHitView[];
  skills: ContextHitView[];
  tools: Pick<ToolView, "name" | "description">[];
}

const searchCommands = async (query: string, signal: AbortSignal): Promise<CommandResults> => {
  const params = new URLSearchParams({ query });
  try {
    return await api.get<CommandResults>(`/context/commands?${params}`, signal);
  } catch (error) {
    if (signal.aborted || !(error instanceof ApiError) || error.status !== 404) throw error;
    const [memories, skills, tools] = await Promise.allSettled([
      api.get<ContextHitView[]>(`/context/search?${params}&kind=memory&limit=6`, signal),
      api.get<ContextHitView[]>(`/context/search?${params}&kind=skill&limit=6`, signal),
      api.get<ToolView[]>(`/tools?${params}&limit=6`, signal),
    ]);
    if (memories.status === "rejected" && skills.status === "rejected" && tools.status === "rejected") throw error;
    return {
      memories: memories.status === "fulfilled" ? memories.value : [],
      skills: skills.status === "fulfilled" ? skills.value : [],
      tools: tools.status === "fulfilled" ? tools.value : [],
    };
  }
};

export const commandSearchQuery = (query: string) =>
  queryOptions({
    queryKey: ["context", "search", "commands", query],
    queryFn: ({ signal }) => searchCommands(query, signal),
    enabled: query.length > 0,
  });
