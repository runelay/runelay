import type { RecentUsageView } from "@runelay/shared";
import { RailBookIcon } from "@/components/layout/rail-icons";
import { useT } from "@/lib/i18n";
import { RecentUsageRow } from "./recent-usage-row";
import { WidgetCard } from "./widget-card";

interface RecentMemoriesWidgetProps {
  items: RecentUsageView[];
  total: number;
}

export function RecentMemoriesWidget({ items, total }: RecentMemoriesWidgetProps) {
  const t = useT();
  const peak = Math.max(0, ...items.map((item) => item.calls));

  return (
    <WidgetCard
      icon={RailBookIcon}
      title={t("overview.recentMemories.title")}
      meta={total > 0 ? t.plural("overview.recentMemories.accesses", total) : undefined}
    >
      {items.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">{t("overview.recentMemories.empty")}</p>
      ) : (
        <ul className="flex flex-col gap-0.5 max-h-80 overflow-y-auto overscroll-contain -mr-2 pr-2 [scrollbar-width:thin]">
          {items.map((item) => (
            <RecentUsageRow key={item.name} item={item} icon={RailBookIcon} color="var(--chart-3)" peak={peak} />
          ))}
        </ul>
      )}
    </WidgetCard>
  );
}
