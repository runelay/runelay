import { Cancel01Icon, Clock01Icon, Globe02Icon, Key01Icon, Robot01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { SecretRequestStatus } from "@runelay/shared";
import { m } from "motion/react";
import { LogoMark } from "@/components/brand/logo-mark";
import { UI_SPRING } from "@/components/ui/display/spring";
import { cn } from "@/lib/utils";
import { agentLogo } from "@/modules/activity/utils/agent-logo";
import { ClientLogo } from "@/modules/setup/components/client-logo";

interface SecretRequestMarksProps {
  agent: string;
  status: SecretRequestStatus;
  sending: boolean;
}

const NEUTRAL = "bg-foreground/15 text-foreground";
const AUTHORIZED = "bg-success text-primary-foreground";

const BADGES = {
  pending: { icon: Key01Icon, tone: NEUTRAL },
  approved: { icon: Tick02Icon, tone: AUTHORIZED },
  used: { icon: Tick02Icon, tone: AUTHORIZED },
  denied: { icon: Cancel01Icon, tone: NEUTRAL },
  expired: { icon: Clock01Icon, tone: NEUTRAL },
} as const;

export function SecretRequestMarks({ agent, status, sending }: SecretRequestMarksProps) {
  const logo = agentLogo(agent);
  const { icon, tone } = BADGES[status];

  return (
    <div aria-hidden className="flex items-center justify-center">
      <span className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-muted dark:bg-card">
        {logo ? (
          <ClientLogo logo={logo} className="size-9" />
        ) : (
          <HugeiconsIcon icon={Robot01Icon} size={34} strokeWidth={1.4} className="text-muted-foreground" />
        )}
      </span>
      <span className="h-px w-7 bg-foreground/20" />
      <m.span
        key={status}
        initial={{ scale: 0.6 }}
        animate={{ scale: 1 }}
        transition={UI_SPRING}
        className={cn("flex size-5 shrink-0 items-center justify-center rounded-full", tone)}
      >
        <HugeiconsIcon icon={icon} size={12} strokeWidth={2.2} />
      </m.span>
      <span className="h-px w-7 bg-foreground/20" />
      {sending ? (
        <span className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-warning/10 text-warning">
          <HugeiconsIcon icon={Globe02Icon} size={34} strokeWidth={1.4} />
        </span>
      ) : (
        <span className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-app-icon">
          <LogoMark className="size-9" />
        </span>
      )}
    </div>
  );
}
