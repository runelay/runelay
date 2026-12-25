import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { PanelActivityIcon } from "@/components/layout/panel-icons";
import { LoadMoreSentinel } from "@/components/ui/data/load-more-sentinel";
import { EmptyState } from "@/components/ui/display/empty-state";
import { useT } from "@/lib/i18n";
import { type ActivityCallsFilter, activityCallsQuery } from "@/modules/activity/api/activity-calls.api";
import { shareEvent } from "@/modules/activity/utils/share-event";
import { ConnectorIcon } from "@/modules/catalog/components/connector-icon";
import { sourcesQuery } from "@/modules/sources/api/sources.api";
import { ActivityDays } from "./activity-days";
import { ActivityRow } from "./activity-row";
import { ActivityRowsSkeleton } from "./activity-rows-skeleton";
import { AgentChip } from "./agent-chip";
import { RemovedKeyChip } from "./removed-key-chip";

interface ActivityListProps {
  filter: ActivityCallsFilter;
  filtered: boolean;
}

export function ActivityList({ filter, filtered }: ActivityListProps) {
  const t = useT();
  const { data: sources } = useQuery(sourcesQuery);
  const { data, isPending, isPlaceholderData, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery({
    ...activityCallsQuery(filter),
    placeholderData: keepPreviousData,
  });

  if (isPending) return <ActivityRowsSkeleton />;

  const calls = data?.pages.flatMap((page) => page.items) ?? [];

  if (calls.length === 0) {
    return (
      <EmptyState
        icon={PanelActivityIcon}
        title={filtered ? t("activity.list.emptyFilteredTitle") : t("activity.list.emptyTitle")}
        description={filtered ? t("activity.list.emptyFilteredDescription") : t("activity.list.emptyDescription")}
      />
    );
  }

  const icons = new Map((sources ?? []).map(({ name, icon, artwork }) => [name, { icon, artwork }]));
  const slowestMs = Math.max(...calls.map((call) => call.durationMs));

  const shareLabel = ({ source, tool }: { source: string; tool: string }) => {
    const event = shareEvent(source, tool);
    return event ? t(event.key, { name: event.name }) : undefined;
  };

  const agentOf = (keyId: string | null, keyName: string | null) => {
    if (keyId === null) return <AgentChip name={t("activity.filters.noAgent")} seed="none" muted />;
    if (keyName === null) return <RemovedKeyChip keyId={keyId} />;
    return <AgentChip name={keyName} seed={keyId} />;
  };

  return (
    <ActivityDays
      items={calls}
      dimmed={isPlaceholderData}
      renderRow={(call) => (
        <ActivityRow
          label={shareLabel(call)}
          leading={<ConnectorIcon name={call.source} icon={null} {...icons.get(call.source)} size="sm" />}
          scope={`${call.source}.`}
          action={call.tool}
          ok={call.ok}
          cached={call.cached}
          meta={agentOf(call.keyId, call.keyName)}
          durationMs={call.durationMs}
          slowestMs={slowestMs}
          createdAt={call.createdAt}
        />
      )}
    >
      <LoadMoreSentinel active={hasNextPage} busy={isFetchingNextPage} onReach={() => fetchNextPage()} />
    </ActivityDays>
  );
}
