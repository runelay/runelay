import { ButtonBone } from "@/components/ui/display/button-bone";
import { SearchBone } from "@/components/ui/display/search-bone";
import { SegmentedBone } from "@/components/ui/display/segmented-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { ActivityRowsSkeleton } from "./activity-rows-skeleton";
import { ActivityStatsSkeleton } from "./activity-stats-skeleton";

export function ActivitySkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex flex-col gap-5">
      <header className="grid gap-x-3 gap-y-0.5 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex min-w-0 items-center gap-2.5">
          <h1 className="text-lg font-semibold">{t("activity.title")}</h1>
          <Skeleton className="h-5.5 w-20 rounded-full" />
        </div>
        <p className="text-[13px] text-pretty text-muted-foreground">{t("activity.description")}</p>
        <SegmentedBone
          labels={[t("activity.view.calls"), t("activity.view.usage")]}
          className="mt-3 sm:-my-1 sm:self-center sm:[grid-area:1/2]"
        />
      </header>
      <ActivityStatsSkeleton />
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <ButtonBone label={t("activity.filters.allAgents")} />
          <ButtonBone label={t("activity.filters.allConnectors")} />
          <SegmentedBone labels={[t("activity.filters.all"), t("activity.filters.ok"), t("activity.filters.error")]} />
          <TextBone className="w-20 text-[12px]" />
        </div>
        <SearchBone className="lg:ml-auto lg:max-w-64" />
      </div>
      <ActivityRowsSkeleton />
    </SkeletonScreen>
  );
}
