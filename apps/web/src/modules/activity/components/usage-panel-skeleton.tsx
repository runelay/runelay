import { useSearch } from "@tanstack/react-router";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { SearchBone } from "@/components/ui/display/search-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { useT } from "@/lib/i18n";
import { usageFilterOf } from "@/modules/activity/api/activity-usage.api";
import { usageAccessOf } from "@/modules/activity/utils/activity-access";
import { usageSearchOf } from "@/modules/activity/utils/activity-search";
import { usePermissions } from "@/modules/teams/hooks/use-can";
import { UsageListSkeleton } from "./usage-list-skeleton";

const FILTER = "h-11 sm:h-9";

export function UsagePanelSkeleton() {
  const t = useT();
  const filter = usageFilterOf(usageSearchOf(useSearch({ strict: false })));
  const {
    canSeeMembers,
    allowed: { groupBy, days },
  } = usageAccessOf(filter, usePermissions());

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2 @2xl:flex-row @2xl:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {canSeeMembers && <ButtonBone label={t(`activity.usage.groups.${groupBy}`)} className={FILTER} />}
          {canSeeMembers && <ButtonBone label={t("activity.filters.allMembers")} className={FILTER} />}
          <ButtonBone label={t("activity.usage.days", { count: days })} className={FILTER} />
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-2 @2xl:justify-end">
          <SearchBone className="min-w-0 flex-1 @2xl:max-w-60" />
          <Skeleton className="h-11 w-36 shrink-0 rounded-lg sm:h-9 @2xl:hidden" />
        </div>
      </div>
      <UsageListSkeleton groupBy={groupBy} />
    </div>
  );
}
