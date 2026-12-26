import { Alert02Icon, Clock01Icon } from "@hugeicons/core-free-icons";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { PanelActivityIcon } from "@/components/layout/panel-icons";
import { RailKeyIcon } from "@/components/layout/rail-icons";
import { formatDuration, formatNumber, formatPercent, formatRelative, formatShortDateTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { type ActivityCallsFilter, activityCallsQuery } from "@/modules/activity/api/activity-calls.api";
import { StatTile } from "./stat-tile";

interface ActivityStatsProps {
  filter: ActivityCallsFilter;
}

export function ActivityStats({ filter }: ActivityStatsProps) {
  const t = useT();
  const { data } = useInfiniteQuery({ ...activityCallsQuery(filter), placeholderData: keepPreviousData });
  const stats = data?.pages[0]?.stats;
  const last = stats?.lastCallAt;

  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      <StatTile
        icon={PanelActivityIcon}
        label={t("activity.stats.calls")}
        value={stats ? formatNumber(stats.calls) : "–"}
        caption={t("activity.key.total")}
      />
      <StatTile
        icon={Alert02Icon}
        label={t("activity.stats.errors")}
        value={stats ? formatPercent(stats.errorRate) : "–"}
        caption={t.plural("activity.stats.errorsCaption", stats?.errors ?? 0, {
          count: formatNumber(stats?.errors ?? 0),
        })}
      />
      <StatTile
        icon={Clock01Icon}
        label={t("activity.stats.latency")}
        value={stats?.averageMs == null ? "–" : formatDuration(stats.averageMs)}
        caption={t("activity.stats.latencyCaption")}
      />
      {filter.keyId ? (
        <StatTile
          icon={Clock01Icon}
          label={t("activity.key.last")}
          value={last ? formatRelative(last) : "–"}
          caption={last ? formatShortDateTime(last) : t("activity.key.never")}
        />
      ) : (
        <StatTile
          icon={RailKeyIcon}
          label={t("activity.stats.agents")}
          value={stats ? formatNumber(stats.agents) : "–"}
          caption={t.plural("activity.stats.agentsCaption", stats?.agents ?? 0)}
        />
      )}
    </div>
  );
}
