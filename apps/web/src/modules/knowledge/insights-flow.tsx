import { ChartHistogramIcon } from "@hugeicons/core-free-icons";
import type { KnowledgeInsights } from "@runelay/shared";
import { formatDay, formatNumber } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { LegendItem } from "@/modules/overview/components/legend-item";
import { WidgetCard } from "@/modules/overview/components/widget-card";

const SERIES = [
  { key: "private", color: "var(--chart-1)" },
  { key: "shared", color: "var(--chart-2)" },
  { key: "edits", color: "var(--chart-3)" },
] as const;

const totalOf = (day: KnowledgeInsights["flow"][number]) => day.private + day.shared + day.edits;

export function InsightsFlow({ flow }: Pick<KnowledgeInsights, "flow">) {
  const t = useT();
  const peak = Math.max(1, ...flow.map(totalOf));
  const first = flow[0];
  const last = flow.at(-1);
  return (
    <WidgetCard icon={ChartHistogramIcon} title={t("knowledge.flow")}>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
        {SERIES.map(({ key, color }) => (
          <LegendItem
            key={key}
            color={color}
            label={t(`knowledge.${key}`)}
            value={formatNumber(flow.reduce((sum, day) => sum + day[key], 0))}
          />
        ))}
      </div>
      <figure className="grid gap-2">
        <div className="flex h-40 items-end gap-1 border-b border-foreground/10">
          {flow.map((day) => {
            const parts = SERIES.map(({ key, color }) => ({ key, color, value: day[key] })).filter(
              ({ value }) => value > 0,
            );
            const label = `${formatDay(day.date)}: ${SERIES.map(({ key }) => `${t(`knowledge.${key}`)} ${formatNumber(day[key])}`).join(", ")}`;
            return (
              <div
                key={day.date}
                role="img"
                aria-label={label}
                title={label}
                className="flex h-full min-w-0 flex-1 flex-col justify-end gap-0.5"
              >
                {parts.map(({ key, color, value }) => (
                  <span
                    key={key}
                    className="mx-auto min-h-0.5 w-full max-w-6 rounded-[3px]"
                    style={{ height: `${(value / peak) * 100}%`, backgroundColor: color }}
                  />
                ))}
              </div>
            );
          })}
        </div>
        <figcaption className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
          <span>{first && formatDay(first.date)}</span>
          <span>{last && formatDay(last.date)}</span>
        </figcaption>
      </figure>
    </WidgetCard>
  );
}
