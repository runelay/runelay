import type { SavedMemoriesView } from "@runelay/shared";
import { RailBookIcon } from "@/components/layout/rail-icons";
import { formatNumber } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { DailyTrend } from "./daily-trend";
import { StatValue } from "./stat-value";
import { WidgetCard } from "./widget-card";

export function SavedMemoriesWidget({ total, daily }: SavedMemoriesView) {
  const t = useT();
  const trend = t("overview.savedMemories.trend", { days: daily.length });

  return (
    <WidgetCard icon={RailBookIcon} title={t("overview.kinds.memories")} meta={t("overview.savedMemories.total")}>
      <StatValue value={formatNumber(total)} caption={trend} />
      <DailyTrend
        daily={daily}
        color="var(--chart-2)"
        label={trend}
        describe={(count) => t.plural("overview.savedMemories.saved", count)}
      />
    </WidgetCard>
  );
}
