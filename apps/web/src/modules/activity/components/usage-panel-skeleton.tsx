import { ACTIVITY_USAGE_GROUPS } from "@runelay/shared";
import { useSearch } from "@tanstack/react-router";
import { SearchBone } from "@/components/ui/display/search-bone";
import { SegmentedBone } from "@/components/ui/display/segmented-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { useT } from "@/lib/i18n";
import { usageFilterOf } from "@/modules/activity/api/activity-usage.api";
import { USAGE_RANGES } from "@/modules/activity/constants/usage.constants";
import { UsageListSkeleton } from "./usage-list-skeleton";

export function UsagePanelSkeleton() {
  const t = useT();
  const { groupBy, days } = usageFilterOf(useSearch({ strict: false }));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SegmentedBone
          labels={ACTIVITY_USAGE_GROUPS.map((value) => t(`activity.usage.groups.${value}`))}
          active={ACTIVITY_USAGE_GROUPS.indexOf(groupBy)}
          fullWidth
          className="sm:w-fit sm:shrink-0"
        />
        <SearchBone className="min-w-0 sm:ml-auto sm:max-w-60" />
        <div className="flex items-center gap-2 sm:shrink-0">
          <SegmentedBone
            labels={USAGE_RANGES.map((count) => t("activity.usage.days", { count }))}
            active={USAGE_RANGES.indexOf(days)}
            fullWidth
            className="min-w-0 flex-1 sm:w-fit sm:flex-none"
          />
          <Skeleton className="h-11 w-36 shrink-0 rounded-lg sm:hidden" />
        </div>
      </div>
      <UsageListSkeleton />
    </div>
  );
}
