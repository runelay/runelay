import { CodeIcon } from "@hugeicons/core-free-icons";
import type { AuditEventView } from "@runelay/shared";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { PanelActivityIcon } from "@/components/layout/panel-icons";
import { LoadMoreSentinel } from "@/components/ui/data/load-more-sentinel";
import { EmptyState } from "@/components/ui/display/empty-state";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { useT } from "@/lib/i18n";
import { apiKeyActivityQuery, type KeyActivityFilter } from "@/modules/api-keys/api/api-keys.api";
import { ConnectorIcon } from "@/modules/catalog/components/connector-icon";
import { sourcesQuery } from "@/modules/sources/api/sources.api";
import { ActivityDays } from "./activity-days";
import { ActivityRow } from "./activity-row";
import { ActivityRowsSkeleton } from "./activity-rows-skeleton";

interface KeyEventListProps {
  keyId: string;
  filter: KeyActivityFilter;
}

const partsOf = ({ kind, action }: AuditEventView) => {
  const split = action.indexOf(kind === "tool" ? "." : " ");
  return { scope: action.slice(0, split), name: action.slice(split + 1) };
};

export function KeyEventList({ keyId, filter }: KeyEventListProps) {
  const t = useT();
  const { data: sources } = useQuery(sourcesQuery);
  const { data, isPending, isPlaceholderData, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery({
    ...apiKeyActivityQuery(keyId, filter),
    placeholderData: keepPreviousData,
  });
  const filtered = Object.values(filter).some(Boolean);

  if (isPending) return <ActivityRowsSkeleton />;

  const events = data?.pages.flatMap((page) => page.items) ?? [];

  if (events.length === 0) {
    return (
      <EmptyState
        icon={PanelActivityIcon}
        title={t(filtered ? "activity.list.emptyFilteredTitle" : "activity.list.emptyTitle")}
        description={t(filtered ? "activity.key.emptyFiltered" : "activity.key.empty")}
      />
    );
  }

  const icons = new Map((sources ?? []).map(({ name, icon, artwork }) => [name, { icon, artwork }]));
  const slowestMs = Math.max(...events.map((event) => event.durationMs ?? 0));

  return (
    <ActivityDays
      items={events}
      dimmed={isPlaceholderData}
      renderRow={(event) => {
        const { scope, name } = partsOf(event);
        const isTool = event.kind === "tool";
        return (
          <ActivityRow
            leading={
              isTool ? (
                <ConnectorIcon name={scope} icon={null} {...icons.get(scope)} size="sm" />
              ) : (
                <GlassTile icon={CodeIcon} color="gray" size="sm" />
              )
            }
            scope={isTool ? `${scope}.` : scope}
            action={name}
            ok={event.ok}
            meta={
              <span className="truncate tabular-nums">
                {[t(isTool ? "activity.key.tool" : "activity.key.request"), event.ip].filter(Boolean).join(" · ")}
              </span>
            }
            durationMs={event.durationMs}
            slowestMs={slowestMs}
            createdAt={event.createdAt}
          />
        );
      }}
    >
      <LoadMoreSentinel active={hasNextPage} busy={isFetchingNextPage} onReach={() => fetchNextPage()} />
    </ActivityDays>
  );
}
