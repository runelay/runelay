import { useSearch } from "@tanstack/react-router";
import { useMobileAction } from "@/components/layout/mobile-create-button";
import { BackBone } from "@/components/ui/display/back-bone";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { PageHeader } from "@/components/ui/display/page-header";
import { SearchBone } from "@/components/ui/display/search-bone";
import { SegmentedBone } from "@/components/ui/display/segmented-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { LibraryRowsSkeleton } from "@/modules/knowledge/library-rows";
import { MEMORY_GRAPH_FRAME, MEMORY_LAYOUTS } from "@/modules/memory/constants/memory.constants";
import { ContextHeader } from "./context-header";
import { ContextRowsSkeleton } from "./context-rows-skeleton";
import { MemoryGraphSkeleton } from "./memory-graph-skeleton";
import { MemoryHealthSkeleton } from "./memory-health-skeleton";

export function MemoryPageSkeleton() {
  const t = useT();
  const { mobile } = useMobileAction();
  const { view = "list" } = useSearch({ from: "/_app/memory/" });

  if (view === "graph")
    return (
      <SkeletonScreen data-full-bleed="graph" className={MEMORY_GRAPH_FRAME}>
        <MemoryGraphSkeleton title={t("memory.page.title")} />
      </SkeletonScreen>
    );

  const toolbar = (
    <div data-mobile-filters className="flex items-center gap-2">
      <SearchBone className="min-w-0 flex-1" />
      {view !== "conflicts" && <IconBone className="size-11 sm:size-9" />}
      <IconBone className="size-11 sm:size-9" />
    </div>
  );

  if (view === "conflicts")
    return (
      <SkeletonScreen className="flex flex-col gap-3 lg:gap-5">
        <div className="flex min-h-11 items-center sm:min-h-6">
          <BackBone label={t("memory.page.title")} />
        </div>
        <PageHeader title={t("memory.view.conflicts")} description={t("memory.view.conflictsHint")} />
        {toolbar}
        <LibraryRowsSkeleton />
      </SkeletonScreen>
    );

  return (
    <SkeletonScreen className="flex flex-col gap-3 lg:gap-5">
      <ContextHeader title={t("memory.page.title")} count={<TextBone className="w-6 text-[13px]" />}>
        {!mobile && <IconBone className="size-9" />}
        {!mobile && <SegmentedBone labels={MEMORY_LAYOUTS.map(({ label }) => t(label))} icons />}
        {!mobile && <ButtonBone label={t("memory.page.create")} />}
      </ContextHeader>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_15rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-3">
          {toolbar}
          {mobile && <Skeleton className="h-13 w-full rounded-xl bg-muted/60 dark:bg-card" />}
          <ContextRowsSkeleton heading={t("memory.groups.week")} />
        </div>
        {!mobile && (
          <aside>
            <MemoryHealthSkeleton />
          </aside>
        )}
      </div>
    </SkeletonScreen>
  );
}
