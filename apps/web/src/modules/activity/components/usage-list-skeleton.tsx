import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { cn } from "@/lib/utils";
import { USAGE_GRID } from "@/modules/activity/constants/usage.constants";

export function UsageListSkeleton() {
  return (
    <SkeletonScreen className="flex flex-col rounded-xl bg-muted/60 p-1 dark:bg-card">
      <div className={cn(USAGE_GRID, "min-h-8 px-4 text-[12px] max-sm:hidden")}>
        <TextBone className="w-12" />
        <TextBone className="ml-auto w-16" />
        <TextBone className="ml-auto w-10" />
        <TextBone className="ml-auto w-14" />
        <TextBone className="ml-auto w-16" />
      </div>
      <ul className="flex flex-col rounded-lg bg-background p-1 shadow-xs dark:bg-muted/40">
        {BONE_WIDTHS.map(({ title }) => (
          <li key={title} className={cn(USAGE_GRID, "px-3 py-2 text-[12px]")}>
            <div className="col-span-2 flex min-h-6 min-w-0 items-center gap-2.5 sm:col-span-1">
              <Skeleton className="size-4 shrink-0 rounded-full" />
              <TextBone className={cn("text-[13px]", title)} />
            </div>
            <TextBone className="ml-auto w-8 text-[13px]" />
            <TextBone className="w-10 sm:ml-auto" />
            <TextBone className="w-8 sm:ml-auto" />
            <TextBone className="ml-auto w-12" />
          </li>
        ))}
      </ul>
    </SkeletonScreen>
  );
}
