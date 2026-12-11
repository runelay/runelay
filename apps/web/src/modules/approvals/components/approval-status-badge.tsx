import type { ApprovalStatus } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const TONES: Record<ApprovalStatus, string> = {
  pending: "bg-warning/10 text-warning",
  approved: "bg-success/10 text-success",
  used: "bg-foreground/[0.06] text-muted-foreground",
  denied: "bg-destructive/10 text-destructive",
  expired: "bg-foreground/[0.06] text-muted-foreground",
};

export function ApprovalStatusBadge({ status }: { status: ApprovalStatus }) {
  const t = useT();

  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors duration-200",
        TONES[status],
      )}
    >
      {t(`approvals.status.${status}`)}
    </span>
  );
}
