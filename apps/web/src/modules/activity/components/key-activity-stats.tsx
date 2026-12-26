import { Alert02Icon, Clock01Icon } from "@hugeicons/core-free-icons";
import { useInfiniteQuery } from "@tanstack/react-query";
import { PanelActivityIcon } from "@/components/layout/panel-icons";
import { formatNumber, formatPercent, formatRelative, formatShortDateTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { ACTIVITY_REFRESH_MS } from "@/modules/activity/constants/activity-filters.constants";
import { apiKeyActivityQuery, type KeyActivityFilter } from "@/modules/api-keys/api/api-keys.api";
import { StatTile } from "./stat-tile";

interface KeyActivityStatsProps {
  keyId: string;
  filter: KeyActivityFilter;
}

export function KeyActivityStats({ keyId, filter }: KeyActivityStatsProps) {
  const t = useT();
  const all = useInfiniteQuery({
    ...apiKeyActivityQuery(keyId, { ...filter, status: undefined }),
    refetchInterval: ACTIVITY_REFRESH_MS,
  });
  const failed = useInfiniteQuery({
    ...apiKeyActivityQuery(keyId, { ...filter, status: "error" }),
    refetchInterval: ACTIVITY_REFRESH_MS,
  });
  const calls = all.data?.pages[0]?.total;
  const errors = failed.data?.pages[0]?.total;
  const last = all.data?.pages[0]?.items[0]?.createdAt;

  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
      <StatTile
        icon={PanelActivityIcon}
        label={t("activity.stats.calls")}
        value={calls === undefined ? "–" : formatNumber(calls)}
        caption={t("activity.key.total")}
      />
      <StatTile
        icon={Alert02Icon}
        label={t("activity.stats.errors")}
        value={calls === undefined || errors === undefined ? "–" : formatPercent(calls ? errors / calls : 0)}
        caption={t.plural("activity.stats.errorsCaption", errors ?? 0, { count: formatNumber(errors ?? 0) })}
      />
      <div className="col-span-2 grid lg:col-span-1">
        <StatTile
          icon={Clock01Icon}
          label={t("activity.key.last")}
          value={last ? formatRelative(last) : "–"}
          caption={last ? formatShortDateTime(last) : t("activity.key.never")}
        />
      </div>
    </div>
  );
}
