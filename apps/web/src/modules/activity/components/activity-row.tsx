import type { ReactNode } from "react";
import { formatDuration, formatShortDateTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ACTIVITY_GRID } from "@/modules/activity/constants/activity-grid.constants";
import { OUTCOME_BADGE } from "@/modules/activity/constants/call-outcome.constants";
import type { CallOutcome } from "@/modules/activity/types/activity.types";

interface ActivityRowProps {
  leading: ReactNode;
  label?: string;
  scope: string;
  action: string;
  outcome: CallOutcome;
  meta: ReactNode;
  author?: ReactNode;
  durationMs: number | null;
  slowestMs: number;
  createdAt: string;
  onOpen: () => void;
}

export function ActivityRow({
  leading,
  label,
  scope,
  action,
  outcome,
  meta,
  author,
  durationMs,
  slowestMs,
  createdAt,
  onOpen,
}: ActivityRowProps) {
  const t = useT();
  const width = Math.max(4, Math.round(((durationMs ?? 0) / Math.max(slowestMs, 1)) * 100));
  const badge = OUTCOME_BADGE[outcome];
  const ok = badge === null;

  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onOpen}
      className={cn(
        ACTIVITY_GRID[author ? "calls" : "events"],
        "min-h-11 w-full rounded-lg px-3 py-2 text-left text-[12px] text-muted-foreground outline-none transition-colors duration-200 hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:ring-inset",
      )}
    >
      <span className="relative flex">
        {leading}
        <span
          aria-hidden
          className={cn(
            "absolute -right-0.5 -bottom-0.5 size-2 rounded-full ring-2 ring-background",
            ok ? "bg-success" : "bg-destructive",
          )}
        />
      </span>
      <span className="flex min-w-0 items-baseline gap-1.5 font-mono text-[12.5px]">
        {label ? (
          <span className="truncate font-sans text-[13px] text-foreground">{label}</span>
        ) : (
          <span className="flex min-w-0 items-baseline gap-1.5">
            <span className="min-w-0 shrink-99 truncate text-muted-foreground">{scope}</span>
            <span className="truncate text-foreground">{action}</span>
          </span>
        )}
        {badge && (
          <span className="shrink-0 rounded-md bg-destructive/10 px-1.5 py-px font-sans text-[10.5px] font-medium text-destructive">
            {t(badge)}
          </span>
        )}
        {outcome === "cached" && (
          <span className="shrink-0 rounded-md bg-muted px-1.5 py-px font-sans text-[10.5px] font-medium text-muted-foreground">
            {t("activity.list.cached")}
          </span>
        )}
      </span>
      <span className="col-start-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 @3xl:contents">
        <span className="flex min-w-0 items-center">{meta}</span>
        {author && <span className="flex min-w-0 items-center">{author}</span>}
      </span>
      <span className="col-start-2 flex flex-row-reverse items-center justify-end gap-3 whitespace-nowrap tabular-nums @3xl:contents">
        <span className="flex items-center justify-end gap-2">
          {durationMs !== null && (
            <span className="hidden h-1 flex-1 overflow-hidden rounded-full bg-muted @4xl:block">
              <span
                className={cn("block h-full rounded-full", ok ? "bg-foreground/35" : "bg-destructive/70")}
                style={{ width: `${width}%` }}
              />
            </span>
          )}
          {durationMs !== null && <span className="text-right @4xl:min-w-14">{formatDuration(durationMs)}</span>}
        </span>
        <time dateTime={createdAt} className="@3xl:text-right">
          {formatShortDateTime(createdAt)}
        </time>
      </span>
    </button>
  );
}
