import {
  AddCircleIcon,
  ArrowRight01Icon,
  Clock01Icon,
  PencilEdit02Icon,
  TimelineListIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { KnowledgeInsights } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { formatDay, formatNumber } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { DailyTrend } from "@/modules/overview/components/daily-trend";
import { StatValue } from "@/modules/overview/components/stat-value";
import { WidgetCard } from "@/modules/overview/components/widget-card";
import { read } from "./api";
import { EventDays } from "./event-days";
import { InsightsFlow } from "./insights-flow";
import { InsightsSkeleton } from "./insights-skeleton";
import { Notice } from "./notice";
import { Period } from "./period";

type Day = KnowledgeInsights["flow"][number];

const CHANGE_TILES = [
  {
    key: "created",
    icon: AddCircleIcon,
    color: "var(--chart-2)",
    count: (day: Day) => day.private + day.shared,
  },
  {
    key: "edits",
    icon: PencilEdit02Icon,
    color: "color-mix(in oklab, var(--chart-3) 75%, var(--foreground))",
    count: (day: Day) => day.edits,
  },
] as const;
const LINK =
  "inline-flex min-h-11 w-fit items-center gap-1 rounded-sm text-[13px] font-medium outline-none transition-colors duration-200 hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-6";

interface InsightsProps {
  days: 30 | undefined;
  onDays: (days: 30 | undefined) => void;
}

export function Insights({ days, onDays }: InsightsProps) {
  const t = useT();
  const query = useQuery(read<KnowledgeInsights>(`/knowledge/insights?days=${days ?? 7}`));
  const data = query.data;
  if (query.isError) return <Notice query={query} />;
  if (!data) return <InsightsSkeleton />;
  return (
    <div className={`${SENSITIVE_CLASS} grid min-w-0 gap-3 text-[13px]`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-pretty text-muted-foreground">
          <span className="font-medium text-foreground tabular-nums">
            {formatDay(data.from)} – {formatDay(data.to)}
          </span>{" "}
          · {t("knowledge.comparePeriod", { days: data.days })}
        </p>
        <Period days={days} onChange={onDays} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {CHANGE_TILES.map(({ key, icon, color, count }) => (
          <WidgetCard key={key} icon={icon} title={t(`knowledge.${key}`)}>
            <div className="@container">
              <div className="flex flex-col gap-4 @xs:flex-row @xs:items-center">
                <div className="shrink-0">
                  <StatValue
                    value={formatNumber(data[key])}
                    caption={t("knowledge.previousValue", { count: formatNumber(data.previous[key]) })}
                  />
                </div>
                <div className="min-w-0 @xs:ml-auto @xs:w-1/2">
                  <DailyTrend
                    daily={data.flow.map((day) => ({ day: day.date, count: count(day) }))}
                    color={color}
                    label={t("knowledge.trend", { name: t(`knowledge.${key}`), days: data.days })}
                    describe={formatNumber}
                  />
                </div>
              </div>
            </div>
          </WidgetCard>
        ))}
      </div>
      <InsightsFlow flow={data.flow} />
      <section className="grid min-w-0 gap-2 pt-2">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold">
            <HugeiconsIcon icon={TimelineListIcon} size={15} strokeWidth={1.7} aria-hidden />
            {t("knowledge.highlights")}
          </h2>
          <Link to="/usage" search={{ groupBy: "memory", days: days ?? 7 }} className={LINK}>
            {t("activity.usage.groups.memory")}
            <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={1.8} aria-hidden />
          </Link>
        </header>
        {data.highlights.length ? (
          <EventDays rows={data.highlights} />
        ) : (
          <p className="flex items-center gap-2 py-2 text-muted-foreground">
            <HugeiconsIcon icon={Clock01Icon} size={15} strokeWidth={1.7} aria-hidden />
            {t("knowledge.noActivity")}
          </p>
        )}
      </section>
    </div>
  );
}
