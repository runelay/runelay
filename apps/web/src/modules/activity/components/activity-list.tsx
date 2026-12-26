import type { ActivityCallView } from "@runelay/shared";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PanelActivityIcon } from "@/components/layout/panel-icons";
import { LoadMoreSentinel } from "@/components/ui/data/load-more-sentinel";
import { EmptyState } from "@/components/ui/display/empty-state";
import { RouteError } from "@/components/ui/display/route-error";
import { useT } from "@/lib/i18n";
import { type ActivityCallsFilter, activityCallsQuery } from "@/modules/activity/api/activity-calls.api";
import { callOutcomeOf } from "@/modules/activity/utils/call-outcome";
import { shareEvent } from "@/modules/activity/utils/share-event";
import { ConnectorIcon } from "@/modules/catalog/components/connector-icon";
import { sourcesQuery } from "@/modules/sources/api/sources.api";
import { ActivityRow } from "./activity-row";
import { ActivityRows } from "./activity-rows";
import { ActivityRowsSkeleton } from "./activity-rows-skeleton";
import { CallAgent } from "./call-agent";
import { CallDetailDialog } from "./call-detail-dialog";
import { MemberChip } from "./member-chip";

interface ActivityListProps {
  filter: ActivityCallsFilter;
  filtered: boolean;
  canSeeMembers: boolean;
}

export function ActivityList({ filter, filtered, canSeeMembers }: ActivityListProps) {
  const t = useT();
  const [detail, setDetail] = useState<ActivityCallView | null>(null);
  const [open, setOpen] = useState(false);
  const { data: sources } = useQuery(sourcesQuery);
  const { data, error, isPending, isPlaceholderData, hasNextPage, isFetchingNextPage, fetchNextPage, refetch } =
    useInfiniteQuery({ ...activityCallsQuery(filter), placeholderData: keepPreviousData });

  if (isPending) return <ActivityRowsSkeleton layout="calls" />;

  if (!data) return error && <RouteError error={error} reset={() => void refetch()} />;

  const calls = data.pages.flatMap((page) => page.items);

  if (calls.length === 0) {
    const emptyFiltered = canSeeMembers
      ? "activity.list.emptyFilteredDescription"
      : "activity.list.emptyFilteredPersonal";
    return (
      <EmptyState
        icon={PanelActivityIcon}
        title={filtered ? t("activity.list.emptyFilteredTitle") : t("activity.list.emptyTitle")}
        description={t(filtered ? emptyFiltered : "activity.list.emptyDescription")}
      />
    );
  }

  const icons = new Map((sources ?? []).map(({ name, icon, artwork }) => [name, { icon, artwork }]));
  const slowestMs = Math.max(...calls.map((call) => call.durationMs));

  const shareLabel = ({ source, tool }: { source: string; tool: string }) => {
    const event = shareEvent(source, tool);
    return event ? t(event.key, { name: event.name }) : undefined;
  };

  const show = (call: ActivityCallView) => {
    setDetail(call);
    setOpen(true);
  };

  return (
    <ActivityRows
      layout="calls"
      items={calls}
      dimmed={isPlaceholderData}
      renderRow={(call) => (
        <ActivityRow
          label={shareLabel(call)}
          leading={<ConnectorIcon name={call.source} icon={null} {...icons.get(call.source)} size="sm" />}
          scope={`${call.source}.`}
          action={call.tool}
          outcome={callOutcomeOf(call)}
          meta={<CallAgent keyId={call.keyId} keyName={call.keyName} revoked={call.keyRevoked} />}
          author={<MemberChip member={call.member} />}
          durationMs={call.durationMs}
          slowestMs={slowestMs}
          createdAt={call.createdAt}
          onOpen={() => show(call)}
        />
      )}
    >
      <LoadMoreSentinel active={hasNextPage} busy={isFetchingNextPage} onReach={() => fetchNextPage()} />
      {detail && <CallDetailDialog call={detail} open={open} onOpenChange={setOpen} />}
    </ActivityRows>
  );
}
