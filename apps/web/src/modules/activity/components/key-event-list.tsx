import { CodeIcon } from "@hugeicons/core-free-icons";
import type { AuditEventView } from "@runelay/shared";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PanelActivityIcon } from "@/components/layout/panel-icons";
import { LoadMoreSentinel } from "@/components/ui/data/load-more-sentinel";
import { EmptyState } from "@/components/ui/display/empty-state";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { RouteError } from "@/components/ui/display/route-error";
import { formatDateTime, formatDuration, formatRelative } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { callOutcomeOf } from "@/modules/activity/utils/call-outcome";
import { apiKeyActivityQuery, type KeyActivityFilter } from "@/modules/api-keys/api/api-keys.api";
import { ConnectorIcon } from "@/modules/catalog/components/connector-icon";
import { sourcesQuery } from "@/modules/sources/api/sources.api";
import { ActivityDetailDialog } from "./activity-detail-dialog";
import { ActivityRow } from "./activity-row";
import { ActivityRows } from "./activity-rows";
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
  const [detail, setDetail] = useState<AuditEventView | null>(null);
  const [open, setOpen] = useState(false);
  const { data: sources } = useQuery(sourcesQuery);
  const { data, error, isPending, isPlaceholderData, hasNextPage, isFetchingNextPage, fetchNextPage, refetch } =
    useInfiniteQuery({ ...apiKeyActivityQuery(keyId, filter), placeholderData: keepPreviousData });
  const filtered = Object.values(filter).some(Boolean);

  if (isPending) return <ActivityRowsSkeleton layout="events" />;

  if (!data) return error && <RouteError error={error} reset={() => void refetch()} />;

  const events = data.pages.flatMap((page) => page.items);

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

  const show = (event: AuditEventView) => {
    setDetail(event);
    setOpen(true);
  };

  return (
    <ActivityRows
      layout="events"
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
            outcome={callOutcomeOf(event)}
            meta={
              <span className="truncate tabular-nums">
                {[t(isTool ? "activity.key.tool" : "activity.key.request"), event.ip].filter(Boolean).join(" · ")}
              </span>
            }
            durationMs={event.durationMs}
            slowestMs={slowestMs}
            createdAt={event.createdAt}
            onOpen={() => show(event)}
          />
        );
      }}
    >
      <LoadMoreSentinel active={hasNextPage} busy={isFetchingNextPage} onReach={() => fetchNextPage()} />
      {detail && (
        <ActivityDetailDialog
          open={open}
          onOpenChange={setOpen}
          title={t("activity.detail.event")}
          rows={[
            {
              label: t(detail.kind === "tool" ? "activity.detail.tool" : "activity.detail.request"),
              value: <span className="font-mono text-[12.5px]">{detail.action}</span>,
            },
            {
              label: t("activity.detail.status"),
              value: (
                <span className={cn(!detail.ok && "text-destructive")}>
                  {t(detail.ok ? "activity.detail.outcome.ok" : "activity.detail.outcome.failed")}
                </span>
              ),
            },
            { label: t("activity.detail.ip"), value: detail.ip ?? "–" },
            {
              label: t("activity.detail.duration"),
              value: detail.durationMs === null ? "–" : formatDuration(detail.durationMs),
            },
            {
              label: t("activity.detail.date"),
              value: <time dateTime={detail.createdAt}>{formatDateTime(detail.createdAt)}</time>,
              hint: formatRelative(detail.createdAt),
            },
          ]}
        />
      )}
    </ActivityRows>
  );
}
