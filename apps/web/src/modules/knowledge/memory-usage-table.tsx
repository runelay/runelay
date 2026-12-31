import { Alert02Icon, TimelineListIcon } from "@hugeicons/core-free-icons";
import type { KnowledgeEvent } from "@runelay/shared";
import { Button } from "@/components/ui/action/button";
import { TABLE_BODY, TABLE_FRAME } from "@/components/ui/data/table-surface";
import { EmptyState } from "@/components/ui/display/empty-state";
import { formatDayHeading } from "@/lib/format";
import { translateError, useT } from "@/lib/i18n";
import { byDay } from "./event-line";
import { KnowledgePageEnd, type useKnowledgePages } from "./knowledge-pages";
import { MemoryUsageHeader } from "./memory-usage-header";
import { MemoryUsageRow } from "./memory-usage-row";
import { MemoryUsageSkeleton } from "./memory-usage-skeleton";

interface MemoryUsageTableProps {
  query: ReturnType<typeof useKnowledgePages<KnowledgeEvent>>;
  filtered: boolean;
  onClear: () => void;
}

export function MemoryUsageTable({ query, filtered, onClear }: MemoryUsageTableProps) {
  const t = useT();

  if (query.isPending) return <MemoryUsageSkeleton />;

  if (!query.data || (query.isError && !query.isFetchNextPageError))
    return (
      <EmptyState
        icon={Alert02Icon}
        title={t("knowledge.usageFailed")}
        description={translateError(query.error)}
        action={
          <Button size="sm" onClick={() => query.refetch()} className="pointer-coarse:h-11">
            {t("common.actions.tryAgain")}
          </Button>
        }
      />
    );

  const rows = query.data.pages.flatMap((page) => page.items);

  if (rows.length === 0 && filtered)
    return (
      <EmptyState
        icon={TimelineListIcon}
        title={t("activity.usage.emptyFilteredTitle")}
        description={t("activity.usage.emptyFilteredDescription")}
        action={
          <Button size="sm" variant="glass" onClick={onClear} className="pointer-coarse:h-11">
            {t("activity.filters.clear")}
          </Button>
        }
      />
    );

  if (rows.length === 0)
    return (
      <EmptyState
        icon={TimelineListIcon}
        title={t("knowledge.emptyTimeline")}
        description={t("knowledge.waitTimeline")}
      />
    );

  return (
    <div className="@container flex flex-col gap-2">
      <table aria-label={t("activity.usage.groups.memory")} className={TABLE_FRAME}>
        <MemoryUsageHeader />
        <tbody className={TABLE_BODY}>
          {byDay(rows).flatMap((day) => [
            <tr key={day.key} className="flex px-3 pt-3 pb-1 text-[12px] text-muted-foreground first:pt-1.5">
              <th scope="colgroup" colSpan={4} className="font-medium">
                <time dateTime={day.at}>{formatDayHeading(day.at)}</time>
              </th>
            </tr>,
            ...day.rows.map((row) => <MemoryUsageRow key={row.id} row={row} />),
          ])}
        </tbody>
      </table>
      <KnowledgePageEnd key={query.data.pages.length} query={query} />
    </div>
  );
}
