import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { cn } from "@/lib/utils";
import { ACTIVITY_GRID } from "@/modules/activity/constants/activity-grid.constants";
import type { ActivityLayout } from "@/modules/activity/types/activity.types";
import { ActivityHeader } from "./activity-header";

const ROWS = [
  ...BONE_WIDTHS,
  ...BONE_WIDTHS.map(({ title }, index) => ({ title, detail: BONE_WIDTHS[5 - index]?.detail })),
];

interface ActivityRowsSkeletonProps {
  layout: ActivityLayout;
}

export function ActivityRowsSkeleton({ layout }: ActivityRowsSkeletonProps) {
  return (
    <SkeletonScreen className="flex flex-col rounded-xl bg-muted/60 p-1 dark:bg-card">
      <ActivityHeader layout={layout} />
      <ul className="flex flex-col rounded-lg bg-background p-1 shadow-xs dark:bg-muted/40">
        {ROWS.map(({ title, detail }) => (
          <li key={title + detail} className={cn(ACTIVITY_GRID[layout], "min-h-11 px-3 py-2 text-[12px]")}>
            <Skeleton className="size-5 rounded-[5px]" />
            <TextBone className={cn("text-[12.5px]", detail)} />
            <div className="col-start-2 flex items-center gap-3 @3xl:contents">
              <TextBone className="w-20" />
              {layout === "calls" && <TextBone className="w-24" />}
            </div>
            <div className="col-start-2 flex items-center gap-3 @3xl:contents">
              <TextBone className="w-10 @3xl:ml-auto" />
              <TextBone className="w-28 @3xl:ml-auto" />
            </div>
          </li>
        ))}
      </ul>
    </SkeletonScreen>
  );
}
