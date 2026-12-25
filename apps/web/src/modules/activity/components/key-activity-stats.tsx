import { Alert02Icon, Clock01Icon } from "@hugeicons/core-free-icons";
import { useInfiniteQuery } from "@tanstack/react-query";
import { PanelActivityIcon } from "@/components/layout/panel-icons";
import { formatNumber, formatPercent, formatRelative, formatShortDateTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { type ActivityCallsFilter, activityCallsQuery } from "@/modules/activity/api/activity-calls.api";
import { apiKeyActivityQuery } from "@/modules/api-keys/api/api-keys.api";
import { type ActivityKind, eventFilterOf } from "./activity-filters";
import { StatTile } from "./stat-tile";

interface KeyActivityStatsProps {
  filter: ActivityCallsFilter;
  kind: ActivityKind;
}

export function KeyActivityStats({ filter, kind }: KeyActivityStatsProps) {
  const t = useT();
  const ofTools = kind === "tools";
  const events = eventFilterOf(ofTools ? "all" : kind, filter);
  const keyId = filter.keyId ?? "";
  const allCalls = useInfiniteQuery({ ...activityCallsQuery({ ...filter, status: undefined }), enabled: ofTools });
  const failedCalls = useInfiniteQuery({ ...activityCallsQuery({ ...filter, status: "error" }), enabled: ofTools });
  const allEvents = useInfiniteQuery({
    ...apiKeyActivityQuery(keyId, { ...events, status: undefined }),
    enabled: !ofTools,
  });
  const failedEvents = useInfiniteQuery({
    ...apiKeyActivityQuery(keyId, { ...events, status: "error" }),
    enabled: !ofTools,
  });
  const all = ofTools ? allCalls : allEvents;
  const failed = ofTools ? failedCalls : failedEvents;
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
        caption={t("activity.stats.errorsCaption", { count: formatNumber(errors ?? 0) })}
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
