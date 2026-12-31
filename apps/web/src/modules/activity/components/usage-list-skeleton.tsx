import type { ActivityUsageGroup } from "@runelay/shared";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { TextBone } from "@/components/ui/display/text-bone";
import { cn } from "@/lib/utils";
import { USAGE_GRID } from "@/modules/activity/constants/usage.constants";

interface UsageListSkeletonProps {
  groupBy: ActivityUsageGroup;
}

export function UsageListSkeleton({ groupBy }: UsageListSkeletonProps) {
  const ofAgent = groupBy === "agent";
  const grid = USAGE_GRID[groupBy];

  return (
    <SkeletonScreen className="flex flex-col rounded-xl bg-muted/60 p-1 dark:bg-card">
      <div className={cn(grid, "hidden min-h-8 px-4 text-[12px] @2xl:grid")}>
        <TextBone className="w-12" />
        {ofAgent && <TextBone className="w-14" />}
        <TextBone className="ml-auto w-16" />
        <TextBone className="ml-auto w-10" />
        <TextBone className="ml-auto w-14" />
        <TextBone className="ml-auto w-16" />
      </div>
      <ul className="flex flex-col rounded-lg bg-background p-1 shadow-xs dark:bg-muted/40">
        {BONE_WIDTHS.map(({ title }) => (
          <li key={title} className={cn(grid, "min-h-13 px-3 py-2 text-[12px]")}>
            <div className="col-span-2 flex min-h-6 min-w-0 items-center gap-2.5 @2xl:col-span-1">
              <Skeleton className={cn("shrink-0 rounded-full", ofAgent ? "size-4" : "size-6")} />
              <TextBone className={cn("text-[13px]", title)} />
            </div>
            {ofAgent && (
              <div className="col-span-3 row-start-2 flex min-w-0 items-center gap-2 @2xl:col-span-1 @2xl:row-start-auto">
                <Skeleton className="size-6 shrink-0 rounded-full" />
                <TextBone className={cn("text-[13px]", title)} />
              </div>
            )}
            <TextBone className="ml-auto w-8 text-[13px]" />
            <TextBone className="w-10 @2xl:ml-auto" />
            <TextBone className="w-8 @2xl:ml-auto" />
            <TextBone className="ml-auto w-12" />
          </li>
        ))}
      </ul>
    </SkeletonScreen>
  );
}
