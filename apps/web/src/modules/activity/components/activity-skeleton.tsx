import { useSearch } from "@tanstack/react-router";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { SearchBone } from "@/components/ui/display/search-bone";
import { SegmentedBone } from "@/components/ui/display/segmented-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ActivityRowsSkeleton } from "./activity-rows-skeleton";
import { ActivityStatsSkeleton } from "./activity-stats-skeleton";
import { UsagePanelSkeleton } from "./usage-panel-skeleton";

const FILTER = "h-11 sm:h-9";
const KINDS = ["tools", "http", "all"] as const;

export function ActivitySkeleton() {
  const t = useT();
  const { tab, keyId, kind = "tools" } = useSearch({ strict: false });
  const onUsage = tab === "usage";
  const ofKey = !onUsage && keyId !== undefined;
  const live = <Skeleton className="h-5.5 w-18 rounded-full" />;
  const status = (
    <>
      <SegmentedBone labels={[t("activity.filters.all"), t("activity.filters.ok"), t("activity.filters.error")]} />
      <TextBone className="w-20 text-[12px]" />
    </>
  );
  const connectors = <ButtonBone label={t("activity.filters.allConnectors")} className={FILTER} />;
  const search = <SearchBone className="lg:ml-auto lg:max-w-64" />;

  return (
    <SkeletonScreen className="flex flex-col gap-5">
      <header className="grid gap-x-3 gap-y-0.5 sm:grid-cols-[minmax(0,1fr)_auto]">
        {ofKey ? (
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
          <>
            <div className="flex min-w-0 items-center gap-2.5">
              <h1 className="text-lg font-semibold">{t("activity.title")}</h1>
              {!onUsage && live}
            </div>
            <p className="text-[13px] text-pretty text-muted-foreground">
              {t(onUsage ? "activity.usage.description" : "activity.description")}
            </p>
          </>
        )}
        <SegmentedBone
          labels={[t("activity.view.calls"), t("activity.view.usage")]}
          active={onUsage ? 1 : 0}
          fullWidth
          className={cn("mt-3 sm:-my-1 sm:w-fit sm:[grid-area:1/2]", ofKey ? "sm:self-start" : "sm:self-center")}
        />
      </header>
      {onUsage ? (
        <UsagePanelSkeleton />
      ) : (
        <>
          <ActivityStatsSkeleton ofKey={ofKey} />
          {ofKey ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Skeleton className={cn(FILTER, "w-28 rounded-lg")} />
                <SegmentedBone
                  labels={KINDS.map((value) => t(`activity.key.types.${value}`))}
                  active={KINDS.indexOf(kind)}
                />
                {kind === "tools" && connectors}
              </div>
              <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
                <div className="flex flex-wrap items-center gap-2">{status}</div>
                {search}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2 lg:flex-row lg:items-start">
              <div className="flex flex-wrap items-center gap-2">
                <ButtonBone label={t("activity.filters.allAgents")} className={FILTER} />
                {connectors}
                {status}
              </div>
              {search}
            </div>
          )}
          <ActivityRowsSkeleton />
        </>
      )}
    </SkeletonScreen>
  );
}
