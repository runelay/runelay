import type { ActivityUsageSort } from "@runelay/shared";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { AnimatePresence } from "motion/react";
import { PanelActivityIcon } from "@/components/layout/panel-icons";
import { LoadMoreSentinel } from "@/components/ui/data/load-more-sentinel";
import { EmptyState } from "@/components/ui/display/empty-state";
import { RouteError } from "@/components/ui/display/route-error";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { type ActivityUsageFilter, activityUsageQuery } from "@/modules/activity/api/activity-usage.api";
import { UsageHeader } from "./usage-header";
import { UsageListSkeleton } from "./usage-list-skeleton";
import { UsageRow } from "./usage-row";

interface UsageListProps {
  filter: ActivityUsageFilter;
  onSort: (sort: ActivityUsageSort) => void;
}

export function UsageList({ filter, onSort }: UsageListProps) {
  const t = useT();
  const { data, error, isPending, isPlaceholderData, hasNextPage, isFetchingNextPage, fetchNextPage, refetch } =
    useInfiniteQuery({ ...activityUsageQuery(filter), placeholderData: keepPreviousData });

  if (isPending) return <UsageListSkeleton />;

  if (!data) return error && <RouteError error={error} reset={() => void refetch()} />;

  const rows = data.pages.flatMap((page) => page.items);

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={PanelActivityIcon}
        title={filter.query ? t("activity.usage.emptyFilteredTitle") : t("activity.usage.emptyTitle")}
        description={filter.query ? t("activity.usage.emptyFilteredDescription") : t("activity.usage.emptyDescription")}
      />
    );
  }

  return (
    <div className={cn("flex flex-col gap-2 transition-opacity duration-200", isPlaceholderData && "opacity-60")}>
      <table
        aria-label={t("activity.view.usage")}
        className="flex w-full flex-col rounded-xl bg-muted/60 p-1 dark:bg-card"
      >
        <UsageHeader groupBy={filter.groupBy} sort={filter.sort} onSort={onSort} />
        <tbody className="flex flex-col rounded-lg bg-background p-1 shadow-xs dark:bg-muted/40">
          <AnimatePresence initial={false}>
            {rows.map((usage) => (
              <UsageRow key={usage.id ?? "none"} usage={usage} groupBy={filter.groupBy} />
            ))}
          </AnimatePresence>
        </tbody>
      </table>
      <p className="text-[12px] text-pretty text-muted-foreground sm:hidden">
        {t("activity.usage.columns.tokens")}: {t("activity.usage.tokensHint")}
      </p>
      <LoadMoreSentinel active={hasNextPage} busy={isFetchingNextPage} onReach={() => fetchNextPage()} />
    </div>
  );
}
