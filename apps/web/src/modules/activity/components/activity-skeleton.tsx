import { useSearch } from "@tanstack/react-router";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { SearchBone } from "@/components/ui/display/search-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { callsFilterOf } from "@/modules/activity/api/activity-calls.api";
import { callsAccessOf } from "@/modules/activity/utils/activity-access";
import { callsSearchOf } from "@/modules/activity/utils/activity-search";
import { usePermissions } from "@/modules/teams/hooks/use-can";
import { ActivityRowsSkeleton } from "./activity-rows-skeleton";
import { ActivityStatsSkeleton } from "./activity-stats-skeleton";

const FILTER = "h-11 sm:h-9";

export function ActivitySkeleton() {
  const t = useT();
  const search = callsSearchOf(useSearch({ strict: false }));
  const {
    canSeeMembers,
    allowed: { keyId },
  } = callsAccessOf(callsFilterOf(search), usePermissions());
  const ofTools = !keyId || !search.kind;
  const live = <Skeleton className="h-5.5 w-18 rounded-full" />;

  return (
    <SkeletonScreen className="@container flex flex-col gap-5">
      {keyId ? (
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <div className="flex min-h-6 items-center gap-x-5 text-[12px] pointer-coarse:min-h-11">
            <TextBone className="w-24" />
            <TextBone className="w-36" />
          </div>
          <div className="flex max-w-full min-w-0 items-center gap-2.5">
            <Skeleton className="size-7.5 shrink-0 rounded-md" />
            <TextBone className="w-44 text-lg" />
            {live}
          </div>
          <TextBone wrap className="text-[13px]">
            {t("activity.key.description")}
          </TextBone>
        </div>
      ) : (
        <header className="flex flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <h1 className="text-lg font-semibold">{t("activity.title")}</h1>
            {live}
          </div>
          <p className="text-[13px] text-pretty text-muted-foreground">{t("activity.description")}</p>
        </header>
      )}
      <ActivityStatsSkeleton ofKey={!ofTools} />
      <div className="flex flex-col gap-2 @2xl:flex-row @2xl:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <ButtonBone label={t("activity.filters.allAgents")} className={FILTER} />
          {canSeeMembers && ofTools && <ButtonBone label={t("activity.filters.allMembers")} className={FILTER} />}
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-2 @2xl:justify-end">
          <TextBone className="w-20 shrink-0 text-[12px]" />
          <SearchBone className="min-w-0 flex-1 @2xl:max-w-60" />
          <Skeleton className="h-11 w-11 shrink-0 rounded-lg sm:h-9 sm:w-24" />
        </div>
      </div>
      <ActivityRowsSkeleton layout={ofTools ? "calls" : "events"} />
    </SkeletonScreen>
  );
}
