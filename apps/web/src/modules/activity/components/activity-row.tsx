import type { ReactNode } from "react";
import { formatDuration } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });

interface ActivityRowProps {
  leading: ReactNode;
  label?: string;
  scope: string;
  action: string;
  ok: boolean;
  cached?: boolean;
  meta: ReactNode;
  durationMs: number | null;
  slowestMs: number;
  createdAt: string;
}

export function ActivityRow({
  leading,
  label,
  scope,
  action,
  ok,
  cached = false,
  meta,
  durationMs,
  slowestMs,
  createdAt,
}: ActivityRowProps) {
  const t = useT();
  const width = Math.max(4, Math.round(((durationMs ?? 0) / Math.max(slowestMs, 1)) * 100));

  return (
    <div className="grid min-h-11 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg px-3 py-2 transition-colors duration-200 hover:bg-muted/50 sm:grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_120px_64px]">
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
            <span className="shrink-0 text-muted-foreground">{scope}</span>
            <span className="truncate text-foreground">{action}</span>
          </span>
        )}
        {!ok && (
          <span className="shrink-0 rounded-md bg-destructive/10 px-1.5 py-px font-sans text-[10.5px] font-medium text-destructive">
            {t("activity.list.failed")}
          </span>
        )}
        {cached && (
          <span className="shrink-0 rounded-md bg-muted px-1.5 py-px font-sans text-[10.5px] font-medium text-muted-foreground">
            {t("activity.list.cached")}
          </span>
        )}
      </span>
      <span className="col-start-2 row-start-2 flex min-w-0 items-center text-[12px] text-muted-foreground sm:col-start-auto sm:row-start-auto">
        {meta}
      </span>
      <span className="hidden items-center gap-2 sm:flex">
        {durationMs !== null && (
          <>
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
              <span
                className={cn("block h-full rounded-full", ok ? "bg-foreground/35" : "bg-destructive/70")}
                style={{ width: `${width}%` }}
              />
            </span>
            <span className="min-w-14 text-right text-[12px] whitespace-nowrap text-muted-foreground tabular-nums">
              {formatDuration(durationMs)}
            </span>
          </>
        )}
      </span>
      <span className="row-span-2 self-center text-right text-[12px] text-muted-foreground tabular-nums sm:row-span-1">
        {timeFormat.format(new Date(createdAt))}
        {durationMs !== null && <span className="mt-1 block sm:hidden">{formatDuration(durationMs)}</span>}
      </span>
    </div>
  );
}
