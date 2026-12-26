import { AnimatePresence, m } from "motion/react";
import { useT } from "@/lib/i18n";
import { clockTime } from "@/lib/use-countdown";
import type { ActiveAuthWait } from "@/modules/auth/types/auth-wait.types";

interface AuthWaitProps {
  scope: ActiveAuthWait["scope"];
  seconds: number;
}

export function AuthWait({ scope, seconds }: AuthWaitProps) {
  const t = useT();

  return (
    <AnimatePresence initial={false}>
      {seconds > 0 && (
        <m.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden"
        >
          <p className="pb-3 text-center text-[13px] text-pretty text-muted-foreground tabular-nums">
            <span aria-hidden>{t(`auth.wait.${scope}`, { time: clockTime(seconds) })}</span>
            <span role="status" className="sr-only">
              {t(`auth.wait.${scope}Short`)}
            </span>
          </p>
        </m.div>
      )}
    </AnimatePresence>
  );
}
