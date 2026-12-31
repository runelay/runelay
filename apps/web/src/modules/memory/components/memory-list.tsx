import type { MemoryListItemView } from "@runelay/shared";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { RailBookIcon } from "@/components/layout/rail-icons";
import { Button } from "@/components/ui/action/button";
import { EmptyState } from "@/components/ui/display/empty-state";
import { FadeIn } from "@/components/ui/display/fade-in";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { KnowledgePageEnd } from "@/modules/knowledge/knowledge-pages";
import { memoriesQuery, type MemoryListFilter } from "@/modules/memory/api/memories.api";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { findFolder } from "@/modules/memory/utils/memory-folders";
import { groupMemories } from "@/modules/memory/utils/memory-groups";
import { ContextItems } from "./context-items";
import { ContextLoadError } from "./context-load-error";
import { ContextRowsSkeleton } from "./context-rows-skeleton";
import { MemoryBulkBar } from "./memory-bulk-bar";
import { MemoryRow } from "./memory-row";

interface MemoryListProps {
  filter: MemoryListFilter;
  selecting: boolean;
  onStopSelecting: () => void;
  onClearFilters: () => void;
}

export function MemoryList({ filter, selecting, onStopSelecting, onClearFilters }: MemoryListProps) {
  const t = useT();
  const { data: folders = [] } = useQuery(memoryFoldersQuery);
  const [selected, setSelected] = useState<string[]>([]);
  const query = useInfiniteQuery({ ...memoriesQuery(filter), placeholderData: keepPreviousData });
  const { isPlaceholderData } = query;
  const [shownQuery, setShownQuery] = useState(filter.query);
  if (!isPlaceholderData && shownQuery !== filter.query) setShownQuery(filter.query);

  if (query.isPending) return <ContextRowsSkeleton heading={filter.query ? undefined : t("memory.groups.week")} />;
  if (!query.data)
    return (
      <ContextLoadError title={t("memory.page.loadFailed")} error={query.error} onRetry={() => void query.refetch()} />
    );

  const { data } = query;
  const memories = data.pages.flatMap((page) => page.items);
  const chosen = selected.filter((slug) => memories.some((memory) => memory.slug === slug));

  const stop = () => {
    onStopSelecting();
    setSelected([]);
  };

  const toggle = (slug: string, next: boolean) =>
    setSelected((current) => (next ? [...current, slug] : current.filter((item) => item !== slug)));

  if (memories.length === 0) {
    const filtered = Boolean(filter.type || filter.pinned || filter.visibility || filter.folder);
    const reason = filter.query ? "emptyQuery" : filtered ? "emptyFilter" : "empty";
    return (
      <EmptyState
        icon={RailBookIcon}
        title={t(`memory.list.${reason}Title`, { query: filter.query })}
        description={t(`memory.list.${reason}Description`)}
        action={
          filtered && (
            <Button size="sm" variant="glass" className="pointer-coarse:h-11" onClick={onClearFilters}>
              {t("activity.filters.clear")}
            </Button>
          )
        }
      />
    );
  }

  const row = (memory: MemoryListItemView) => (
    <MemoryRow
      memory={memory}
      folder={findFolder(folders, memory.folderId)}
      selected={selecting && chosen.includes(memory.slug)}
      onSelectedChange={selecting ? (next) => toggle(memory.slug, next) : undefined}
    />
  );

  return (
    <FadeIn
      className={cn(
        "-mx-3 flex min-w-0 flex-col transition-opacity duration-200 [--list-top:0px] max-lg:[--list-top:var(--mobile-top)]",
        isPlaceholderData && "opacity-60",
      )}
    >
      {selecting && (
        <MemoryBulkBar
          all={memories.map(({ slug }) => slug)}
          chosen={chosen}
          folders={folders}
          onChange={setSelected}
          onDone={stop}
        />
      )}
      {shownQuery ? (
        <ContextItems items={memories}>{row}</ContextItems>
      ) : (
        groupMemories(memories).map(({ id, items }) => (
          <section key={id} className="not-first:mt-3">
            <h2
              className={cn(
                "sticky z-5 bg-background px-3 py-2 text-[12px] font-medium text-muted-foreground",
                selecting ? "top-[calc(var(--list-top)+3rem)]" : "top-(--list-top)",
              )}
            >
              {t(`memory.groups.${id}`)}
            </h2>
            <ContextItems items={items}>{row}</ContextItems>
          </section>
        ))
      )}
      <KnowledgePageEnd key={data.pages.length} query={query} />
    </FadeIn>
  );
}
