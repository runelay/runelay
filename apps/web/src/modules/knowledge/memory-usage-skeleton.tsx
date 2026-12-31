import { TABLE_BODY, TABLE_FRAME, TABLE_HEAD } from "@/components/ui/data/table-surface";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { MEMORY_USAGE_COLUMNS, MEMORY_USAGE_GRID } from "@/modules/activity/constants/usage.constants";

export function MemoryUsageSkeleton() {
  const t = useT();
  return (
    <SkeletonScreen className={cn("@container", TABLE_FRAME)}>
      <div className="hidden @xl:block">
        <div className={cn(MEMORY_USAGE_GRID, TABLE_HEAD)}>
          {MEMORY_USAGE_COLUMNS.map((column) => (
            <span key={column} className="last:text-right">
              {t(`activity.usage.columns.${column}`)}
            </span>
          ))}
        </div>
      </div>
      <div className={TABLE_BODY}>
        {BONE_WIDTHS.map(({ title }) => (
          <div key={title} className={cn(MEMORY_USAGE_GRID, "px-3 py-2")}>
            <div className="flex min-h-6 items-center gap-2.5">
              <Skeleton className="size-4 shrink-0 rounded-full" />
              <TextBone className="w-14 text-[13px]" />
            </div>
            <div className="order-3 basis-full pl-6.5 @xl:order-none @xl:pl-0">
              <TextBone className={cn("text-[13px]", title)} />
            </div>
            <div className="order-1 flex grow basis-0 items-center gap-2 @xl:order-none">
              <Skeleton className="size-5 shrink-0 rounded-full" />
              <TextBone className="w-20 text-[13px]" />
            </div>
            <TextBone className="order-2 w-14 text-[12px] @xl:order-none @xl:ml-auto" />
          </div>
        ))}
      </div>
    </SkeletonScreen>
  );
}
