import type { ActivityUsageGroup, ActivityUsageView } from "@runelay/shared";
import { m } from "motion/react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { formatCompact, formatNumber, formatPercent, formatRelative } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { USAGE_GRID } from "@/modules/activity/constants/usage.constants";
import { usageMemberOf } from "@/modules/activity/utils/activity-member";
import { AgentChip } from "./agent-chip";
import { MemberChip } from "./member-chip";

interface UsageRowProps {
  usage: ActivityUsageView;
  groupBy: ActivityUsageGroup;
}

export function UsageRow({ usage, groupBy }: UsageRowProps) {
  const t = useT();
  const { id, name, revoked = false, calls, errorRate, changePercent, estimatedTokens, lastUsedAt } = usage;
  const ofAgent = groupBy === "agent";
  const member = <MemberChip member={usageMemberOf(usage, groupBy)} detailed />;
  const agentName = id === null ? t("activity.filters.noAgent") : (name ?? t("activity.usage.removed.agent"));

  return (
    <m.tr
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ ...UI_SPRING, mass: 0.7 }}
      className={cn(
        USAGE_GRID[groupBy],
        "list-row-lazy min-h-13 overflow-hidden rounded-lg px-3 py-2 text-[12px] text-muted-foreground tabular-nums transition-colors duration-200 hover:bg-muted/50",
      )}
    >
      <td className="col-span-2 flex min-h-6 min-w-0 items-center gap-2.5 @2xl:col-span-1">
        {ofAgent && (
          <span className="flex size-4 shrink-0 items-center justify-center">
            <AgentChip name={agentName} seed={id ?? "none"} muted={name === null || revoked} hideName />
          </span>
        )}
        {ofAgent && (
          <span className={cn("truncate text-[13px] font-medium", name !== null && "text-foreground")}>
            {agentName}
          </span>
        )}
        {ofAgent && revoked && name !== null && (
          <span className="shrink-0 rounded-md bg-muted px-1.5 py-px text-[10.5px] font-medium">
            {t("activity.list.revoked")}
          </span>
        )}
        {!ofAgent && member}
      </td>
      {ofAgent && (
        <td className="col-span-3 row-start-2 flex min-w-0 items-center @2xl:col-span-1 @2xl:row-start-auto">
          {member}
        </td>
      )}
      <td className="flex items-baseline justify-end gap-1.5 whitespace-nowrap">
        {changePercent !== null && (
          <span className="text-[11px]">
            {changePercent > 0 && "+"}
            {formatPercent(changePercent / 100)}
          </span>
        )}
        <span className="text-right text-[13px] font-medium text-foreground @2xl:min-w-10">{formatNumber(calls)}</span>
        <span className="lowercase @2xl:hidden">{t("activity.usage.columns.calls")}</span>
      </td>
      <td className={cn("whitespace-nowrap @2xl:text-right", errorRate > 0 && "text-destructive")}>
        <span className="@2xl:hidden">{t("activity.usage.columns.errors")} </span>
        {formatPercent(errorRate)}
      </td>
      <td className="whitespace-nowrap @2xl:text-right">
        <span className="@2xl:hidden">{t("activity.usage.columns.tokens")} </span>
        {estimatedTokens === null ? "–" : formatCompact(estimatedTokens)}
      </td>
      <td className="text-right whitespace-nowrap">{lastUsedAt ? formatRelative(lastUsedAt) : "–"}</td>
    </m.tr>
  );
}
