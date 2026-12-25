import type { ApprovalFilter } from "@runelay/shared";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { AnimatePresence, m } from "motion/react";
import { PanelApprovalsIcon } from "@/components/layout/panel-icons";
import { LoadMoreSentinel } from "@/components/ui/data/load-more-sentinel";
import { EmptyState } from "@/components/ui/display/empty-state";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { approvalsQuery } from "@/modules/approvals/api/approvals.api";
import { ApprovalRow } from "./approval-row";
import { ApprovalRowsSkeleton } from "./approval-rows-skeleton";

export function ApprovalList({ tab }: { tab: ApprovalFilter }) {
  const t = useT();
  const { data, isPending, isPlaceholderData, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery({
    ...approvalsQuery(tab),
    placeholderData: keepPreviousData,
  });

  if (isPending) return <ApprovalRowsSkeleton />;

  const approvals = data?.pages.flatMap((page) => page.items) ?? [];

  if (approvals.length === 0) {
    return (
      <EmptyState
        icon={PanelApprovalsIcon}
        title={t(tab === "pending" ? "approvals.empty.pendingTitle" : "approvals.empty.historyTitle")}
        description={t(tab === "pending" ? "approvals.empty.pendingDescription" : "approvals.empty.historyDescription")}
      />
    );
  }

  return (
    <div className={cn("flex flex-col gap-2 transition-opacity duration-200", isPlaceholderData && "opacity-60")}>
      <ul className="flex flex-col gap-2">
        <AnimatePresence initial={false}>
          {approvals.map((approval) => (
            <m.li
              key={approval.id}
              layout
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ ...UI_SPRING, mass: 0.7 }}
              className="overflow-hidden"
            >
              <ApprovalRow approval={approval} />
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
      <LoadMoreSentinel active={hasNextPage} busy={isFetchingNextPage} onReach={() => fetchNextPage()} />
    </div>
  );
}
