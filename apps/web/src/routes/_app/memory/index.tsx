import { ArrowLeft01Icon, CheckmarkSquare02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MEMORY_FOLDER_NONE } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useLocation, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";
import { useMobileAction, usePagePermission } from "@/components/layout/mobile-create-button";
import { IconAction } from "@/components/ui/action/icon-action";
import { PageHeader } from "@/components/ui/display/page-header";
import { useT } from "@/lib/i18n";
import { type RawSearch, searchBoolean, searchEnum, searchString, searchValidator } from "@/lib/search-params";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import { type ActiveFilter, ActiveFilters } from "@/modules/activity/components/active-filters";
import { CONFLICT_REASON_VALUES } from "@/modules/knowledge/conflict-search";
import { LibraryRowsSkeleton } from "@/modules/knowledge/library-rows";
import { memoriesQuery, type MemoryListFilter } from "@/modules/memory/api/memories.api";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { ContextHeader } from "@/modules/memory/components/context-header";
import { CreateMemoryDialog } from "@/modules/memory/components/create-memory-dialog";
import { MemoryActions } from "@/modules/memory/components/memory-actions";
import { MemoryFilterPopover } from "@/modules/memory/components/memory-filter-popover";
import { MemoryGraphSkeleton } from "@/modules/memory/components/memory-graph-skeleton";
import { MemoryHealthCard } from "@/modules/memory/components/memory-health-card";
import { MemoryHealthDisclosure } from "@/modules/memory/components/memory-health-disclosure";
import { MemoryList } from "@/modules/memory/components/memory-list";
import { MemoryPageSkeleton } from "@/modules/memory/components/memory-page-skeleton";
import { MemorySearch } from "@/modules/memory/components/memory-search";
import { MemoryTotal } from "@/modules/memory/components/memory-total";
import {
  MEMORY_FILTER_VALUES,
  MEMORY_GRAPH_FRAME,
  MEMORY_TYPE_LABEL,
  MEMORY_VIEWS,
  type MemoryLayout,
} from "@/modules/memory/constants/memory.constants";
import { useFolderFilter } from "@/modules/memory/hooks/use-folder-filter";
import { findFolder } from "@/modules/memory/utils/memory-folders";
import { editMemorySearch, MEMORY_QUERY_LIMIT, memorySearch } from "@/modules/memory/utils/question-search";
import { VISIBILITY_VALUES } from "@/modules/teams/constants/teams.constants";

const MemoryGraph = lazy(() =>
  import("@/modules/memory/components/memory-graph").then((module) => ({ default: module.MemoryGraph })),
);
const Conflicts = lazy(() => import("@/modules/knowledge/conflicts").then((module) => ({ default: module.Conflicts })));

const validateSearch = searchValidator((search: RawSearch) => ({
  query: searchString(search.query),
  filter: searchEnum(MEMORY_FILTER_VALUES, search.filter),
  pinned: searchBoolean(search.pinned),
  view: searchEnum(MEMORY_VIEWS, search.view),
  visibility: searchEnum(VISIBILITY_VALUES, search.visibility),
  folder: searchString(search.folder),
  reason: searchEnum(CONFLICT_REASON_VALUES, search.reason),
}));

type MemorySearchParams = ReturnType<typeof validateSearch>;

const NO_FILTERS = { filter: undefined, pinned: undefined, visibility: undefined, folder: undefined };

const listFilterOf = ({ query = "", filter, pinned, visibility, folder }: MemorySearchParams): MemoryListFilter => ({
  query,
  type: filter === "pinned" ? undefined : filter,
  pinned: filter === "pinned" || pinned || undefined,
  visibility,
  folder,
});

export const Route = createFileRoute("/_app/memory/")({
  validateSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps, location }) => {
    void context.queryClient.prefetchQuery(memoryFoldersQuery);
    if (!deps.view || deps.view === "list")
      void context.queryClient.prefetchInfiniteQuery(
        memoriesQuery(listFilterOf(memorySearch(deps, location.state.memoryQuestion))),
      );
  },
  pendingComponent: MemoryPageSkeleton,
  component: MemoryPage,
});

function MemoryPage() {
  const t = useT();
  const { mobile } = useMobileAction();
  const question = useLocation({ select: ({ state }) => state.memoryQuestion });
  const address = Route.useSearch();
  const pageSearch = memorySearch(address, question);
  const { query, view = "list", folder } = pageSearch;
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: folders = [] } = useQuery(memoryFoldersQuery);
  const createFolderId = folder && folder !== MEMORY_FOLDER_NONE ? folder : null;
  const [creating, setCreating] = useState(false);
  const [graphDraftFolder, setGraphDraftFolder] = useState<string | null>(null);
  const [selecting, setSelecting] = useState(false);
  const canWrite = usePagePermission("memories.write");
  const listFilter = listFilterOf(pageSearch);
  const { type, pinned, visibility } = listFilter;

  const search = (value: string) => {
    const next = editMemorySearch(value, question);
    return navigate({ search: (prev) => ({ ...prev, query: next.query }), state: next.state, replace: true });
  };
  const refine = (fields: Partial<MemorySearchParams>) =>
    void navigate({ state: true, search: (prev) => ({ ...prev, ...fields }), replace: true });
  const clearFilters = () => refine(NO_FILTERS);
  const folderFilter = useFolderFilter(folders, folder, () => refine({ folder: undefined }));

  if (view === "conflicts") {
    return (
      <section className="flex flex-col gap-3 lg:gap-5">
        <Link
          to="/memory"
          search={{ folder }}
          className="flex min-h-11 w-fit items-center gap-1.5 rounded-sm text-[13px] text-muted-foreground outline-none transition-colors duration-200 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-6"
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={1.8} aria-hidden />
          {t("memory.page.title")}
        </Link>
        <PageHeader title={t("memory.view.conflicts")} description={t("memory.view.conflictsHint")} />
        <Suspense fallback={<LibraryRowsSkeleton />}>
          <Conflicts
            search={{ query: address.query, reason: address.reason, folder }}
            onChange={(fields) => void navigate({ search: (prev) => ({ ...prev, ...fields }), replace: true })}
          />
        </Suspense>
      </section>
    );
  }

  const openCreate = () => {
    if (view === "graph") setGraphDraftFolder(findFolder(folders, createFolderId)?.id ?? null);
    setCreating(true);
  };

  const actions = (
    <MemoryActions
      canWrite={canWrite}
      view={view}
      onViewChange={(next: MemoryLayout) => refine({ view: next === "list" ? undefined : next })}
      onCreate={openCreate}
    />
  );
  if (view === "graph") {
    return (
      <section data-full-bleed="graph" className={MEMORY_GRAPH_FRAME}>
        {mobile && actions}
        <Suspense fallback={<MemoryGraphSkeleton title={t("memory.page.title")} />}>
          <MemoryGraph
            title={t("memory.page.title")}
            filter={listFilter}
            onQueryChange={search}
            onClearFolder={() => refine({ folder: undefined })}
            actions={mobile ? undefined : actions}
          />
        </Suspense>
        <CreateMemoryDialog
          allowImport={canWrite}
          key={graphDraftFolder ?? "unfiled"}
          open={creating}
          onOpenChange={setCreating}
          folders={folders}
          defaultFolderId={graphDraftFolder}
        />
      </section>
    );
  }

  const filters: ActiveFilter[] = [
    ...(type
      ? [
          {
            id: "type",
            label: t("memory.fields.type"),
            value: t(MEMORY_TYPE_LABEL[type]),
            onRemove: () => refine({ filter: undefined }),
          },
        ]
      : []),
    ...(pinned
      ? [
          {
            id: "pinned",
            label: t("memory.pin.label"),
            value: t("memory.filters.pinned"),
            onRemove: () => refine({ pinned: undefined, filter: type }),
          },
        ]
      : []),
    ...(visibility
      ? [
          {
            id: "visibility",
            label: t("teams.visibility.label"),
            value: t(`teams.visibility.${visibility}`),
            onRemove: () => refine({ visibility: undefined }),
          },
        ]
      : []),
    ...folderFilter,
  ];

  return (
    <section className="flex flex-col gap-3 lg:gap-5">
      {mobile && actions}
      <ContextHeader title={t("memory.page.title")} count={<MemoryTotal filter={listFilter} />}>
        {!mobile && actions}
      </ContextHeader>
      <div className="grid grid-cols-1 gap-8 lg:items-start lg:has-[aside:not(:empty)]:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <div>
            <div data-mobile-filters className="flex items-center gap-2">
              <MemorySearch
                value={query}
                placeholder={t("memory.page.search")}
                onSearch={search}
                maxLength={question ? MEMORY_QUERY_LIMIT : undefined}
                className={cn("min-w-0 flex-1", question && SENSITIVE_CLASS)}
              />
              <IconAction
                icon={CheckmarkSquare02Icon}
                label={t("teams.bulk.select")}
                size="icon"
                className="max-sm:size-11"
                disabled={selecting}
                onClick={() => setSelecting(true)}
              />
              <MemoryFilterPopover
                type={type}
                pinned={pinned}
                visibility={visibility}
                onChange={(next) =>
                  refine({ filter: next.type, pinned: next.pinned || undefined, visibility: next.visibility })
                }
              />
            </div>
            <ActiveFilters filters={filters} onClear={clearFilters} />
          </div>
          {mobile && <MemoryHealthDisclosure />}
          <MemoryList
            filter={listFilter}
            selecting={selecting}
            onStopSelecting={() => setSelecting(false)}
            onClearFilters={clearFilters}
          />
        </div>
        {!mobile && (
          <aside className="sticky top-8 empty:hidden">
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
