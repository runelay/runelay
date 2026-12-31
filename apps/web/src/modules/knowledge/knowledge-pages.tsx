import type { Page } from "@runelay/shared";
import { useInfiniteQuery, type UseInfiniteQueryResult } from "@tanstack/react-query";
import { LoadMoreSentinel } from "@/components/ui/data/load-more-sentinel";
import { api } from "@/lib/api-client";
import { pageUrl, type Params } from "./model";
import { Notice } from "./notice";

export function useKnowledgePages<T>(path: string, filters: Params, keepFor = 0) {
  return useInfiniteQuery({
    queryKey: ["knowledge", path, filters],
    queryFn: ({ pageParam, signal }) => api.get<Page<T>>(pageUrl(path, filters, pageParam), signal),
    initialPageParam: 0,
    getNextPageParam: (page, _pages, cursor) =>
      page.nextCursor !== null && page.nextCursor > cursor ? page.nextCursor : undefined,
    staleTime: Math.min(keepFor, 30_000),
    gcTime: keepFor,
  });
}

export function KnowledgePageEnd({ query }: { query: UseInfiniteQueryResult }) {
  const next = () => query.fetchNextPage({ cancelRefetch: false });
  if (query.isFetchNextPageError) return <Notice query={{ error: query.error, refetch: next }} />;
  return (
    <LoadMoreSentinel
      active={query.hasNextPage && query.fetchStatus === "idle" && !query.isError}
      busy={query.isFetchingNextPage}
      onReach={() => {
        if (query.hasNextPage && query.fetchStatus === "idle" && !query.isError) void next();
      }}
    />
  );
}
