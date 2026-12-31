import {
  Alert02Icon,
  Analytics01Icon,
  ChartHistogramIcon,
  PieChartIcon,
  PlugSocketIcon,
  Wrench01Icon,
} from "@hugeicons/core-free-icons";
import { PanelSkillsIcon } from "@/components/layout/panel-icons";
import { RailBookIcon } from "@/components/layout/rail-icons";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { McpEndpoint } from "@/modules/settings/components/mcp-endpoint";
import { RankedRowsSkeleton } from "./ranked-rows-skeleton";
import { StatBone } from "./stat-bone";
import { UsageRowsSkeleton } from "./usage-rows-skeleton";
import { WidgetCard } from "./widget-card";

const BARS = [
  "h-[38%]",
  "h-[52%]",
  "h-[44%]",
  "h-[70%]",
  "h-[61%]",
  "h-[30%]",
  "h-[26%]",
  "h-[56%]",
  "h-[78%]",
  "h-[92%]",
  "h-[66%]",
  "h-[84%]",
  "h-[41%]",
  "h-[35%]",
];

export function OverviewSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex flex-col gap-6">
      <header className="grid min-w-0 gap-3">
        <TextBone className="w-72 max-w-full text-xl" />
        <div className="flex h-14 items-center gap-2 rounded-xl bg-muted/70 py-1.5 pr-1.5 pl-4 sm:h-[52px]">
          <Skeleton className="size-5 shrink-0 rounded-full" />
          <TextBone className="w-52 max-w-[45%] text-[15px]" />
          <Skeleton className="ml-auto size-9 shrink-0 rounded-lg" />
          <Skeleton className="size-9 shrink-0 rounded-lg" />
        </div>
      </header>
      <div className="flex flex-col gap-0.5">
        <TextBone className="w-64 text-[13px]" />
        <McpEndpoint compact className="mt-1.5" />
      </div>
      <div className="-mt-3 grid gap-3 *:min-w-0 md:grid-cols-3">
        <WidgetCard icon={Analytics01Icon} title={t("overview.callsWidget.title")}>
          <StatBone />
          <Skeleton className="mt-auto h-16 bg-muted/60" />
        </WidgetCard>
        <WidgetCard icon={Alert02Icon} title={t("overview.errorRate.title")}>
          <StatBone />
          <div className="mt-auto flex flex-col gap-2 text-[11px]">
            <Skeleton className="h-8 rounded-sm" />
            <div className="flex justify-between">
              <TextBone className="w-12" />
              <TextBone className="w-12" />
            </div>
          </div>
        </WidgetCard>
        <WidgetCard icon={PlugSocketIcon} title={t("overview.connections.title")}>
          <StatBone />
        </WidgetCard>
        <WidgetCard icon={ChartHistogramIcon} title={t("overview.daily.title")} className="md:col-span-3">
          <div className="flex flex-col gap-2 text-[11px]">
            <div>
              <div className="flex h-56 items-end gap-1 pt-5">
                {BARS.map((bar) => (
                  <Skeleton key={bar} className={cn("flex-1 rounded-sm", bar)} />
                ))}
              </div>
              <div className="h-px bg-foreground/10" />
            </div>
            <div className="flex justify-between">
              <TextBone className="w-12" />
              <TextBone className="w-12" />
            </div>
          </div>
        </WidgetCard>
        <WidgetCard icon={PieChartIcon} title={t("overview.usageByKind.title")}>
          <div className="my-auto flex flex-col gap-4">
            <div className="mx-auto aspect-[200/108] w-full max-w-64 overflow-hidden">
              <Skeleton className="aspect-square rounded-full" />
            </div>
            <div className="mx-auto grid w-fit grid-cols-[auto_auto] gap-x-6 gap-y-2 text-[12px]">
              <TextBone className="w-24" />
              <TextBone className="w-20" />
              <TextBone className="w-20" />
              <TextBone className="w-24" />
            </div>
          </div>
        </WidgetCard>
        <WidgetCard icon={PlugSocketIcon} title={t("overview.topConnectors.title")}>
          <RankedRowsSkeleton />
        </WidgetCard>
        <WidgetCard icon={PanelSkillsIcon} title={t("overview.recentSkills.title")}>
          <UsageRowsSkeleton />
        </WidgetCard>
        <WidgetCard icon={Wrench01Icon} title={t("overview.topTools.title")} className="md:col-span-2">
          <ul className="flex flex-col gap-0.5">
            {BONE_WIDTHS.map(({ title, detail }) => (
              <li key={title} className="flex min-h-8 items-center gap-3 text-[12px]">
                <TextBone className="ml-1 w-3" />
                <Skeleton className="size-5 rounded-[5px]" />
                <TextBone className={detail} />
                <TextBone className="ml-auto w-8" />
              </li>
            ))}
          </ul>
        </WidgetCard>
        <WidgetCard icon={RailBookIcon} title={t("overview.recentMemories.title")}>
          <UsageRowsSkeleton />
        </WidgetCard>
      </div>
    </SkeletonScreen>
  );
}
