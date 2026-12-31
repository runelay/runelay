import { useSearch } from "@tanstack/react-router";
import { useMobileAction } from "@/components/layout/mobile-create-button";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { PageActions, PageHeader } from "@/components/ui/display/page-header";
import { SearchBone } from "@/components/ui/display/search-bone";
import { SegmentedBone } from "@/components/ui/display/segmented-bone";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { MEMORY_FILTER_TITLE, MEMORY_GRAPH_FRAME, MEMORY_VIEW_BONE } from "@/modules/memory/constants/memory.constants";
import { MemoryGraphSkeleton } from "./memory-graph-skeleton";
import { MemoryHealthSkeleton } from "./memory-health-skeleton";
import { MemoryRowsSkeleton } from "./memory-rows-skeleton";

export function MemoryPageSkeleton() {
  const t = useT();
  const { mobile } = useMobileAction();
  const { view, filter = "all", pinned } = useSearch({ strict: false });
  const title = t(MEMORY_FILTER_TITLE[filter === "all" && pinned ? "pinned" : filter]);

  if (view === "graph")
    return (
      <SkeletonScreen data-full-bleed="graph" className={MEMORY_GRAPH_FRAME}>
        <MemoryGraphSkeleton title={title} />
      </SkeletonScreen>
    );

  return (
    <SkeletonScreen data-mobile-tools className="flex flex-col gap-5">
      <PageHeader
        title={title}
        description={<TextBone wrap>{t.plural("memory.page.total", 10)}</TextBone>}
        actions={
          !mobile && (
            <PageActions className="flex min-w-0 flex-wrap items-center gap-2">
              <IconBone className="size-9" />
              <SegmentedBone
                icons
                labels={[t("memory.view.list"), t("memory.view.graph")]}
                className={MEMORY_VIEW_BONE}
              />
              <ButtonBone label={t("memory.page.create")} />
            </PageActions>
          )
        }
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
        <div className="order-2 flex min-w-0 flex-col gap-4 lg:order-1">
          <div data-mobile-filters className="flex items-center gap-2">
            <SearchBone className="min-w-0 flex-1" />
            <IconBone className="size-11 sm:size-9" />
            {mobile ? <IconBone className="size-11" /> : <ButtonBone label={t("teams.bulk.select")} ghost />}
          </div>
          <MemoryRowsSkeleton />
        </div>
        {!mobile && (
          <aside className="order-1 lg:order-2">
            <MemoryHealthSkeleton />
          </aside>
        )}
      </div>
    </SkeletonScreen>
  );
}
