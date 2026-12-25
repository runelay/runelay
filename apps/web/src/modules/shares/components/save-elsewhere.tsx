import type { ShareKind } from "@runelay/shared";
import { m } from "motion/react";
import { useState } from "react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { cue } from "@/lib/sound";
import { TEXT_ACTION } from "@/modules/shares/constants/text-action.constants";

interface SaveElsewhereProps {
  kind: ShareKind;
  readFirst?: boolean;
}

export function SaveElsewhere({ kind, readFirst = false }: SaveElsewhereProps) {
  const t = useT();
  const [step, setStep] = useState<"asked" | "copied" | "failed" | null>(null);

  const copy = () =>
    navigator.clipboard.writeText(window.location.href).then(
      () => {
        cue("success");
        setStep("copied");
      },
      () => setStep("failed"),
    );

  return (
    <m.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={UI_SPRING}
      role="status"
      className="mt-3 flex max-w-90 flex-col items-center text-center text-[13px] text-pretty text-muted-foreground sm:mt-4"
    >
      {step ? (
        <div className="contents">
          {t(step === "failed" ? "shares.page.copyByHand" : `shares.page.elsewhereHint.${kind}`)}
          {step !== "failed" && (
            <button type="button" data-sound="tap" onClick={copy} className={TEXT_ACTION}>
              {t(step === "copied" ? "shares.copied" : "shares.copy")}
            </button>
          )}
        </div>
      ) : (
        <span className="flex flex-wrap items-center justify-center gap-x-1">
          {readFirst && t("shares.page.readFirst")}
          <button type="button" data-sound="tap" onClick={() => setStep("asked")} className={TEXT_ACTION}>
            {t("shares.page.elsewhere")}
          </button>
        </span>
      )}
    </m.div>
  );
}
