import type { ContextHitView, ContextMatchGroup, Page, ToolView } from "@runelay/shared";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export type SearchOrder = "rank" | "asc" | "desc";
export type SearchKind = ContextHitView["kind"];

const matches = (params: Record<string, string>) =>
  api.get<Page<ContextMatchGroup>>(`/context/matches?${new URLSearchParams(params)}`);

export const contextSearchQuery = (query: string, kind: SearchKind, sort: SearchOrder) =>
  infiniteQueryOptions({
    queryKey: ["context", "matches", kind, query, sort],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => matches({ query, kind, sort, cursor: String(pageParam) }),
    getNextPageParam: (page) => page.nextCursor,
    enabled: query.length > 0,
  });

export const excerptsQuery = (query: string, kind: SearchKind, hit: ContextMatchGroup) =>
  infiniteQueryOptions({
    queryKey: ["context", "excerpts", kind, query, hit.slug, hit.count, hit.excerpts],
    initialPageParam: hit.nextOffset ?? 0,
    queryFn: async ({ pageParam }) =>
      (await matches({ query, kind, slug: hit.slug, offset: String(pageParam) })).items[0] ?? null,
    getNextPageParam: (page) => page?.nextOffset,
    enabled: false,
  });

export const toolSearchQuery = (query: string) =>
  queryOptions({
    queryKey: ["tools", query],
    queryFn: () => api.get<ToolView[]>(`/tools?${new URLSearchParams({ query, limit: "6" })}`),
    enabled: query.length > 0,
  });
