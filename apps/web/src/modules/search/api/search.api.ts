import type { ContextHitView, ContextMatchGroup, Page, ToolView } from "@runelay/shared";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api-client";

export type SearchOrder = "rank" | "asc" | "desc";
export type SearchKind = ContextHitView["kind"];

type Hits = Page<ContextMatchGroup> | ContextHitView[];

interface CommandResults {
  memories: Hits;
  skills: Hits;
  tools: Pick<ToolView, "name" | "description">[];
}

const searchCommands = async (query: string, sort: SearchOrder, signal: AbortSignal): Promise<CommandResults> => {
  const params = new URLSearchParams({ query });
  try {
    return await api.get<CommandResults>(`/context/commands?${params}&sort=${sort}`, signal);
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

export const commandSearchQuery = (query: string, sort: SearchOrder) =>
  queryOptions({
    queryKey: ["context", "search", "commands", query, sort],
    queryFn: ({ signal }) => searchCommands(query, sort, signal),
    enabled: query.length > 0,
  });

const matches = (params: Record<string, string>, signal: AbortSignal) =>
  api.get<Page<ContextMatchGroup>>(`/context/matches?${new URLSearchParams(params)}`, signal);

export const moreMatchesQuery = (query: string, kind: SearchKind, sort: SearchOrder, cursor: number | null) =>
  infiniteQueryOptions({
    queryKey: ["context", "matches", kind, query, sort, cursor],
    initialPageParam: cursor ?? 0,
    queryFn: ({ pageParam, signal }) => matches({ query, kind, sort, cursor: String(pageParam) }, signal),
    getNextPageParam: (page, _pages, previous) =>
      page.nextCursor != null && page.nextCursor > previous ? page.nextCursor : undefined,
    enabled: false,
  });

export const excerptsQuery = (query: string, kind: SearchKind, hit: ContextMatchGroup) =>
  infiniteQueryOptions({
    queryKey: ["context", "excerpts", kind, query, hit.slug, hit.count, hit.excerpts, hit.nextOffset],
    initialPageParam: hit.nextOffset ?? 0,
    queryFn: async ({ pageParam, signal }) =>
      (await matches({ query, kind, slug: hit.slug, offset: String(pageParam) }, signal)).items[0] ?? null,
    getNextPageParam: (page, _pages, previous) =>
      page?.nextOffset != null && page.nextOffset > previous ? page.nextOffset : undefined,
    enabled: false,
  });
