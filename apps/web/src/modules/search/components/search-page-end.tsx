import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import { useIsPresent } from "motion/react";
import { Button } from "@/components/ui/action/button";
import { LoadMoreSentinel } from "@/components/ui/data/load-more-sentinel";
import { useT } from "@/lib/i18n";

type PagedQuery = UseInfiniteQueryResult<InfiniteData<unknown>>;

interface Source {
  label: string;
  cursor: number | null;
  query: PagedQuery;
}

const next = (query: PagedQuery) => query.fetchNextPage({ cancelRefetch: false });
const ready = ({ cursor, query }: Source) =>
  cursor != null && (query.data ? query.hasNextPage : true) && !query.isError && query.fetchStatus === "idle";

export function SearchPageEnd({ sources }: { sources: Source[] }) {
  const t = useT();
  const present = useIsPresent();
  if (!present) return null;
  const busy = sources.some(({ query }) => query.isFetching);
  return (
    <>
      {sources.map(
        ({ query, label, cursor }) =>
          cursor != null &&
          query.isError && (
            <div
              key={label}
              role="alert"
              className="flex items-center justify-between gap-2 px-2.5 py-1 text-xs text-muted-foreground"
            >
              <span>
                {label} · {t("search.error")}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={query.fetchStatus !== "idle"}
                onClick={() => void next(query)}
              >
                {t("search.retry")}
              </Button>
            </div>
          ),
      )}
      <LoadMoreSentinel
        key={sources.map(({ query }) => query.data?.pages.length ?? 0).join("-")}
        active={!busy && sources.some(ready)}
        busy={busy}
        rootMargin="0px"
        onReach={() => {
          if (busy) return;
          for (const source of sources) if (ready(source)) void next(source.query);
        }}
      />
    </>
  );
}
