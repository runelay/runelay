import { CancelCircleIcon, CheckmarkCircle02Icon, Clock01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { SecretRequestStatus } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type SecretRequestOutcomeStatus = Exclude<SecretRequestStatus, "pending">;

const OUTCOMES = {
  approved: { icon: CheckmarkCircle02Icon, tone: "text-success" },
  used: { icon: CheckmarkCircle02Icon, tone: "text-muted-foreground" },
  denied: { icon: CancelCircleIcon, tone: "text-destructive" },
  expired: { icon: Clock01Icon, tone: "text-muted-foreground" },
} as const;

export function SecretRequestOutcome({ status }: { status: SecretRequestOutcomeStatus }) {
  const t = useT();
  const { icon, tone } = OUTCOMES[status];

  return (
    <div role="status" className="flex items-start gap-3">
      <HugeiconsIcon icon={icon} size={20} strokeWidth={1.6} className={cn("mt-px shrink-0", tone)} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-sm font-semibold">{t(`secrets.request.state.${status}Title`)}</p>
        <p className="text-[13px] text-pretty text-muted-foreground">
          {t(`secrets.request.state.${status}Description`)}
        </p>
      </div>
    </div>
  );
}
