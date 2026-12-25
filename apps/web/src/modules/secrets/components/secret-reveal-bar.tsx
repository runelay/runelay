import type { SecretView } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { Button } from "@/components/ui/action/button";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { useProtectionActions } from "@/modules/protection/hooks/use-protection-actions";
import { hideValues, useRevealedValues } from "@/modules/protection/stores/reveal.store";
import { useUnlock } from "@/modules/protection/stores/unlock.store";
import { useRevealActions } from "@/modules/secrets/hooks/use-reveal-actions";

const ACTION = "h-11 text-foreground sm:h-7";

export function SecretRevealBar({ secret }: { secret: SecretView }) {
  const t = useT();
  const shown = useRevealedValues();
  const { open, minutesLeft } = useUnlock();
  const { lock } = useProtectionActions();
  const { reveal } = useRevealActions(secret);
  const fields = secret.fieldNames?.length ?? 0;
  const everything = shown.size === fields;

  return (
    <AnimatePresence initial={false}>
      {(open || fields > 1) && (
        <m.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={UI_SPRING}
          className="overflow-hidden"
        >
          <div className="flex items-center gap-1.5 pl-3.5 text-xs text-muted-foreground">
            <span className="min-w-0 flex-1">{open && t("protection.unlock.openFor", { minutes: minutesLeft })}</span>
            {fields > 1 && (
              <Button
                variant="ghost"
                size="sm"
                loading={reveal.isPending}
                onClick={() => (everything ? hideValues() : reveal.mutate(undefined))}
                className={ACTION}
              >
                {t(everything ? "secrets.detail.hideAll" : "secrets.detail.showAll")}
              </Button>
            )}
            {open && (
              <Button variant="ghost" size="sm" onClick={() => lock.mutate()} className={ACTION}>
                {t("protection.unlock.lock")}
              </Button>
            )}
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
