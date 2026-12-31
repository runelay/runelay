import {
  Cancel01Icon,
  CenterFocusIcon,
  MinusSignIcon,
  NeuralNetworkIcon,
  PlusSignIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MEMORY_FOLDER_NONE } from "@runelay/shared";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/action/button";
import { IconAction } from "@/components/ui/action/icon-action";
import { EmptyState } from "@/components/ui/display/empty-state";
import { FadeIn } from "@/components/ui/display/fade-in";
import { Skeleton } from "@/components/ui/display/skeleton";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { type MemoryListFilter, memoriesQuery, memoryGraphQuery } from "@/modules/memory/api/memories.api";
import { MEMORY_GRAPH_GLASS } from "@/modules/memory/constants/memory.constants";
import { useMemoryGraph } from "@/modules/memory/hooks/use-memory-graph";
import { findFolder } from "@/modules/memory/utils/memory-folders";
import { MemoryFolderDot } from "./memory-folder-dot";
import { MemorySearch } from "./memory-search";

interface MemoryGraphProps {
  title: string;
  filter: MemoryListFilter;
  onQueryChange: (query: string) => void;
  onClearFolder: () => void;
  actions: ReactNode;
}

export function MemoryGraph({ title, filter, onQueryChange, onClearFolder, actions }: MemoryGraphProps) {
  const t = useT();
  const { data, isPending } = useQuery(memoryGraphQuery);
  const { query } = filter;
  const search = useInfiniteQuery({
    ...memoriesQuery(filter),
    enabled: query !== "",
    placeholderData: keepPreviousData,
  });
  const results = query ? search.data?.pages : undefined;
  const found = results?.flatMap(({ items }) => items.map(({ slug }) => slug)) ?? null;
  const folder = findFolder(data?.folders, filter.folder);
  const unfiled = filter.folder === MEMORY_FOLDER_NONE;
  const folderName = unfiled ? t("memory.folders.none") : folder?.name;
  const { attach, highlight, fit, zoomIn, zoomOut, spotlight } = useMemoryGraph(
    data,
    found,
    unfiled ? MEMORY_FOLDER_NONE : (folder?.id ?? null),
  );
  const ready = Boolean(data && data.nodes.length > 0);
  const foundText = () => {
    if (!found) return null;
    if (found.length === 0) return t("memory.graph.foundNone");
    const total = results?.[0]?.total ?? found.length;
    if (total > found.length) return t("memory.graph.foundPart", { shown: found.length, total });
    return t.plural("memory.graph.found", total);
  };

  return (
    <div ref={spotlight} className="absolute inset-0 bottom-[var(--nav-lift,0px)]">
      {isPending && <Skeleton className="absolute inset-0 rounded-none bg-muted/40" />}
      {!isPending && !ready && (
        <div className="absolute inset-0 flex items-center justify-center p-6">
          <EmptyState
            icon={NeuralNetworkIcon}
            title={t("memory.graph.emptyTitle")}
            description={t("memory.graph.emptyDescription")}
          />
        </div>
      )}
      {ready && (
        <FadeIn className="absolute inset-0">
          <div ref={attach} aria-label={t("memory.graph.label")} role="img" className="absolute inset-0" />
        </FadeIn>
      )}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between gap-3 p-3 pb-[calc(max(0.75rem,env(safe-area-inset-bottom))+var(--island-space,0px))]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div
            data-mobile-filters
            className={cn(
              MEMORY_GRAPH_GLASS,
              "pointer-events-auto flex max-w-full items-center gap-2 p-1 pl-3.5",
              !actions && "w-full max-w-md min-w-0 max-[26rem]:pl-1",
            )}
          >
            <h1
              className={cn("shrink-0 text-[13px] font-semibold tracking-[-0.01em]", !actions && "max-[26rem]:sr-only")}
            >
              {title}
            </h1>
            <MemorySearch
              value={query}
              placeholder={t("memory.graph.search")}
              className="w-60 min-w-0 transition-[width] duration-300 ease-[cubic-bezier(0.2,0,0,1)] focus-within:w-80"
              onSearch={onQueryChange}
            />
          </div>
          {actions && (
            <div
              className={cn(MEMORY_GRAPH_GLASS, "pointer-events-auto flex max-w-full flex-wrap items-center gap-1 p-1")}
            >
              {actions}
            </div>
          )}
        </div>
        <div className="flex items-end justify-between gap-2">
          <div className="flex min-w-0 flex-col items-start gap-2">
            {folderName && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={t("memory.folders.clearHighlight", { name: folderName })}
                title={folderName}
                onClick={onClearFolder}
                className={cn(
                  MEMORY_GRAPH_GLASS,
                  "pointer-events-auto min-h-11 max-w-[min(100%,16rem)] text-xs text-foreground sm:min-h-8",
                )}
              >
                <MemoryFolderDot color={folder?.color} />
                <span className="min-w-0 truncate">{folderName}</span>
                <HugeiconsIcon
                  icon={Cancel01Icon}
                  className="size-3.5 text-muted-foreground"
                  strokeWidth={1.8}
                  aria-hidden
                />
              </Button>
            )}
            <p
              ref={highlight}
              aria-live="polite"
              className={cn(
                "px-1 text-xs text-pretty text-foreground transition-opacity duration-200 empty:hidden",
                search.isPlaceholderData && "opacity-60",
              )}
            >
              {foundText()}
            </p>
            <p className="pointer-events-auto px-1 pb-1 text-xs text-muted-foreground/80 tabular-nums">
              {data && ready
                ? `${t.plural("memory.graph.nodes", data.nodes.length)} · ${t.plural("memory.graph.links", data.edges.length)}`
                : null}
            </p>
          </div>
          {ready && (
            <div className={cn(MEMORY_GRAPH_GLASS, "pointer-events-auto flex shrink-0 items-center gap-0.5 p-1")}>
              <IconAction icon={CenterFocusIcon} label={t("memory.graph.fit")} side="top" onClick={fit} />
              <IconAction icon={MinusSignIcon} label={t("memory.graph.zoomOut")} side="top" onClick={zoomOut} />
              <IconAction icon={PlusSignIcon} label={t("memory.graph.zoomIn")} side="top" onClick={zoomIn} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
