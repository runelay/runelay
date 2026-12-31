import { useMobileAction } from "@/components/layout/mobile-create-button";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { SearchBone } from "@/components/ui/display/search-bone";
import { SegmentedBone } from "@/components/ui/display/segmented-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { MEMORY_GRAPH_GLASS, MEMORY_VIEW_BONE } from "@/modules/memory/constants/memory.constants";

export function MemoryGraphSkeleton({ title }: { title: string }) {
  const { mobile } = useMobileAction();
  const t = useT();

  return (
    <SkeletonScreen className="absolute inset-0">
      <Skeleton className="absolute inset-0 rounded-none bg-muted/40" />
      <div className="absolute inset-0 flex flex-wrap content-start items-start justify-between gap-2 p-3">
        <div className={cn(MEMORY_GRAPH_GLASS, "flex max-w-full items-center gap-2 p-1 pl-3.5")}>
          <h1 className="shrink-0 text-[13px] font-semibold tracking-[-0.01em]">{title}</h1>
          <SearchBone className="w-60 min-w-0" />
        </div>
        {!mobile && (
          <div className={cn(MEMORY_GRAPH_GLASS, "flex max-w-full flex-wrap items-center gap-1 p-1")}>
            <IconBone className="size-9" />
            <SegmentedBone
              icons
              labels={[t("memory.view.list"), t("memory.view.graph")]}
              active={1}
              className={MEMORY_VIEW_BONE}
            />
            <ButtonBone
              label={t("memory.page.create")}
              className="pr-3 pl-9 max-sm:size-11 max-sm:overflow-hidden max-sm:p-0"
            />
          </div>
        )}
      </div>
    </SkeletonScreen>
  );
}
