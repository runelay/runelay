import { cn } from "@/lib/utils";

export function ConflictNumber({ value }: { value: 1 | 2 }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-5 shrink-0 items-center justify-center rounded-sm text-[11px] font-semibold tabular-nums",
        value === 1 ? "bg-destructive/15 text-destructive" : "bg-success/15 text-success",
      )}
    >
      {value}
    </span>
  );
}
