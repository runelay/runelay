import { ArrowRight02Icon, MinusSignIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/action/button";
import { IconAction } from "@/components/ui/action/icon-action";
import { useT } from "@/lib/i18n";
import { readStorage, writeStorage } from "@/lib/storage";
import { useSetupProgress } from "@/modules/setup/hooks/use-setup-progress";
import { CLOUD_VERSION } from "@/modules/system/constants/cloud.constants";
import { useCloudServer } from "@/modules/system/hooks/use-cloud-server";
import { ProgressRing } from "./progress-ring";

interface GettingStartedCardProps {
  organizationId: string;
  mobile?: boolean;
  onNavigate?: () => void;
}

const EASE = [0.2, 0, 0, 1] as const;

export function GettingStartedCard({ organizationId, onNavigate, mobile = false }: GettingStartedCardProps) {
  const t = useT();
  const { currentStep, completed, total, finished, loaded, scope } = useSetupProgress(organizationId);
  const storageKey = `runelay-onboarding-dismissed:${scope}`;
  const [dismissed, setDismissed] = useState(() => readStorage(storageKey) === "true");
  const cloud = useCloudServer();
  const visible = loaded && !dismissed && !finished;

  const dismiss = () => {
    setDismissed(true);
    writeStorage(storageKey, "true");
  };

  if (loaded && finished && cloud) {
    return <span className="mx-auto w-fit py-1 font-mono text-xs text-muted-foreground">v{CLOUD_VERSION}</span>;
  }

  if (mobile)
    return visible ? (
      <div className="mobile-more-row focus-within:bg-foreground/5">
        <Link
          to="/setup"
          onClick={onNavigate}
          data-sound="tap"
          className="col-span-2 -mx-2.5 flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl px-2.5 py-1"
          title={t("onboarding.continue")}
        >
          <span className="grid size-6 shrink-0 place-items-center">
            <ProgressRing value={completed / Math.max(total, 1)} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate">{t("onboarding.title")}</span>
            <span className="block truncate text-[11px] font-normal text-muted-foreground">
              {t("onboarding.nextStep", { step: currentStep ? t(currentStep.title).toLowerCase() : "" })}
            </span>
          </span>
          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
            {completed}/{total}
          </span>
        </Link>
        <IconAction
          icon={MinusSignIcon}
          label={t("onboarding.dismiss")}
          className="size-11 justify-self-center"
          onClick={dismiss}
        />
      </div>
    ) : null;

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <m.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.3, ease: EASE }}
          className="overflow-hidden"
        >
          <div className="flex flex-col gap-2.5 rounded-xl bg-card/70 p-3 ring-1 ring-border/60">
            <div className="flex items-center gap-2">
              <ProgressRing value={completed / Math.max(total, 1)} />
              <span className="text-[13px] font-medium">{t("onboarding.title")}</span>
              <span className="ml-auto text-[11px] text-muted-foreground tabular-nums">
                {completed}/{total}
              </span>
            </div>

            <AnimatePresence initial={false} mode="popLayout">
              <m.div
                key={currentStep?.id ?? "loading"}
                initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -4, filter: "blur(4px)" }}
                transition={{ duration: 0.3, ease: EASE }}
                className="flex flex-col gap-2.5"
              >
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t("onboarding.nextStep", { step: currentStep ? t(currentStep.title).toLowerCase() : "" })}
                </p>
                <div className="flex items-center gap-1.5">
                  <Link
                    to="/setup"
                    onClick={onNavigate}
                    data-sound="tap"
                    className={buttonVariants({ size: "sm", className: "flex-1 gap-1.5" })}
                  >
                    <HugeiconsIcon icon={ArrowRight02Icon} size={15} strokeWidth={1.8} />
                    {t("onboarding.continue")}
                  </Link>
                  <IconAction icon={MinusSignIcon} label={t("onboarding.dismiss")} variant="glass" onClick={dismiss} />
                </div>
              </m.div>
            </AnimatePresence>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
