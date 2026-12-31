import { CheckmarkSquare02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MEMORY_FOLDER_NONE } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";
import { useMobileAction, usePagePermission } from "@/components/layout/mobile-create-button";
import { Button } from "@/components/ui/action/button";
import { PageHeader } from "@/components/ui/display/page-header";
import { useT } from "@/lib/i18n";
import { type RawSearch, searchBoolean, searchEnum, searchString, searchValidator } from "@/lib/search-params";
import { type MemoryListFilter, memoriesQuery } from "@/modules/memory/api/memories.api";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { CreateMemoryDialog } from "@/modules/memory/components/create-memory-dialog";
import { MemoryActions } from "@/modules/memory/components/memory-actions";
import { MemoryFilterPopover } from "@/modules/memory/components/memory-filter-popover";
import { MemoryGraphSkeleton } from "@/modules/memory/components/memory-graph-skeleton";
import { MemoryHealthCard } from "@/modules/memory/components/memory-health-card";
import { MemoryList } from "@/modules/memory/components/memory-list";
import { MemoryPageSkeleton } from "@/modules/memory/components/memory-page-skeleton";
import { MemorySearch } from "@/modules/memory/components/memory-search";
import { MemoryTotal } from "@/modules/memory/components/memory-total";
import {
  MEMORY_FILTER_TITLE,
  MEMORY_FILTER_VALUES,
  MEMORY_GRAPH_FRAME,
  MEMORY_VIEWS,
} from "@/modules/memory/constants/memory.constants";
import { findFolder } from "@/modules/memory/utils/memory-folders";
import { VISIBILITY_VALUES } from "@/modules/teams/constants/teams.constants";

const MemoryGraph = lazy(() =>
  import("@/modules/memory/components/memory-graph").then((module) => ({ default: module.MemoryGraph })),
);

const validateSearch = searchValidator((search: RawSearch) => ({
  query: searchString(search.query),
  filter: searchEnum(MEMORY_FILTER_VALUES, search.filter),
  pinned: searchBoolean(search.pinned),
  view: searchEnum(MEMORY_VIEWS, search.view),
  visibility: searchEnum(VISIBILITY_VALUES, search.visibility),
  folder: searchString(search.folder),
}));

type MemorySearchParams = ReturnType<typeof validateSearch>;

const listFilterOf = ({
  query = "",
  filter = "all",
  pinned,
  visibility,
  folder,
}: MemorySearchParams): MemoryListFilter => ({
  query,
  type: filter === "all" || filter === "pinned" ? undefined : filter,
  pinned: filter === "pinned" || pinned || undefined,
  visibility,
  folder,
});

export const Route = createFileRoute("/_app/memory/")({
  validateSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => {
    void context.queryClient.prefetchQuery(memoryFoldersQuery);
    if (deps.view !== "graph") void context.queryClient.prefetchInfiniteQuery(memoriesQuery(listFilterOf(deps)));
  },
  pendingComponent: MemoryPageSkeleton,
  component: MemoryPage,
});

function MemoryPage() {
  const t = useT();
  const { mobile } = useMobileAction();
  const canWrite = usePagePermission("memories.write");
  const pageSearch = Route.useSearch();
  const { query = "", filter = "all", pinned, view = "list", visibility, folder } = pageSearch;
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: folders = [] } = useQuery(memoryFoldersQuery);
  const createFolderId = folder && folder !== MEMORY_FOLDER_NONE ? folder : null;
  const [creating, setCreating] = useState(false);
  const [graphFolderId, setGraphFolderId] = useState<string | null>(null);
  const [selecting, setSelecting] = useState(false);
  const search = (value: string) =>
    navigate({ search: (prev) => ({ ...prev, query: value || undefined }), replace: true });
  const type = filter === "pinned" ? "all" : filter;
  const onlyPinned = filter === "pinned" || Boolean(pinned);
  const listFilter = listFilterOf(pageSearch);
  const title = t(MEMORY_FILTER_TITLE[type === "all" && onlyPinned ? "pinned" : type]);

  const actions = (
    <MemoryActions
      canWrite={canWrite}
      view={view}
      onViewChange={(next) =>
        navigate({ search: (prev) => ({ ...prev, view: next === "list" ? undefined : next }), replace: true })
      }
      onCreate={() => {
        if (view === "graph") setGraphFolderId(findFolder(folders, createFolderId)?.id ?? null);
        setCreating(true);
      }}
    />
  );

  if (view === "graph") {
    return (
      <section data-full-bleed="graph" className={MEMORY_GRAPH_FRAME}>
        {mobile && actions}
        <Suspense fallback={<MemoryGraphSkeleton title={title} />}>
          <MemoryGraph
            title={title}
            filter={listFilter}
            onQueryChange={search}
            onClearFolder={() => navigate({ search: (prev) => ({ ...prev, folder: undefined }), replace: true })}
            actions={mobile ? undefined : actions}
          />
        </Suspense>
        <CreateMemoryDialog
          allowImport={canWrite}
          key={graphFolderId ?? "unfiled"}
          open={creating}
          onOpenChange={setCreating}
          folders={folders}
          defaultFolderId={graphFolderId}
        />
      </section>
    );
  }

  return (
    <section data-mobile-tools className="flex flex-col gap-5">
      {mobile && actions}
      <PageHeader
        title={title}
        description={<MemoryTotal filter={listFilter} />}
        actions={mobile ? undefined : actions}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
        <div className="order-2 flex min-w-0 flex-col gap-4 lg:order-1">
          <div data-mobile-filters className="flex items-center gap-2">
            <MemorySearch
              value={query}
              placeholder={t("memory.page.search")}
              onSearch={search}
              className="min-w-0 flex-1"
            />
            <MemoryFilterPopover
              type={type}
              pinned={onlyPinned}
              onChange={(nextType, nextPinned) =>
                navigate({
                  search: (prev) => ({
                    ...prev,
                    filter: nextType === "all" ? undefined : nextType,
                    pinned: nextPinned || undefined,
                  }),
                  replace: true,
                })
              }
              visibility={visibility}
              onVisibilityChange={(next) =>
                navigate({ search: (prev) => ({ ...prev, visibility: next }), replace: true })
              }
            />
            {!selecting && (
              <Button
                variant="ghost"
                size="sm"
                className={mobile ? "shrink-0 max-[26rem]:w-11 max-[26rem]:px-0" : undefined}
                onClick={() => setSelecting(true)}
              >
                <HugeiconsIcon icon={CheckmarkSquare02Icon} strokeWidth={1.6} />
                <span className="[[data-mobile-navigation]_&]:max-[26rem]:sr-only">{t("teams.bulk.select")}</span>
              </Button>
            )}
          </div>
          <MemoryList filter={listFilter} selecting={selecting} onSelectingChange={setSelecting} />
        </div>
        {!mobile && (
          <aside className="order-1 lg:sticky lg:top-8 lg:order-2">
            <MemoryHealthCard />
          </aside>
        )}
      </div>
      <CreateMemoryDialog
        allowImport={canWrite}
        key={createFolderId ?? "unfiled"}
        open={creating}
        onOpenChange={setCreating}
        folders={folders}
        defaultFolderId={createFolderId}
      />
    </section>
  );
}
