import { Clock01Icon, PlusSignIcon, RefreshIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery } from "@tanstack/react-query";
import { m, useReducedMotion } from "motion/react";
import { LogoMark } from "@/components/brand/logo-mark";
import { Button } from "@/components/ui/action/button";
import { UI_REDUCED_MOTION, UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { onboardingQuery } from "@/modules/onboarding/api/onboarding.api";
import { AGENT_LOGOS, AGENT_POLL_MS } from "@/modules/setup/constants/setup.constants";
import { ClientLogo } from "./client-logo";

interface ConnectionResultProps {
  onStart: (retry: boolean) => void;
}

export function ConnectionResult({ onStart }: ConnectionResultProps) {
  const t = useT();
  const reduce = useReducedMotion();
  const { data, isError, refetch } = useQuery({
    ...onboardingQuery,
    refetchInterval: ({ state }) =>
      state.data?.steps.some((step) => step.id === "agent" && step.done) ? false : AGENT_POLL_MS,
  });
  const active = data?.steps.some((step) => step.id === "agent" && step.done) ?? false;
  const side = (right: boolean) => (
    <div className={cn("flex items-center gap-2.5", right && "flex-row-reverse")}>
      <span className="hidden size-8 items-center justify-center rounded-lg bg-muted/50 opacity-60 @sm:flex">
        <ClientLogo logo={AGENT_LOGOS[right ? "cursor" : "gemini"] ?? null} />
      </span>
      <span className="flex size-10 items-center justify-center rounded-xl bg-muted/70">
        <ClientLogo logo={AGENT_LOGOS[right ? "codex" : "claude"] ?? null} className="size-5" />
      </span>
      <div className={cn("flex gap-1.5", right && "flex-row-reverse")}>
        {[0, 1, 2].map((dot) => (
          <m.span
            key={dot}
            className={cn("size-1 rounded-full", active ? "bg-success/60" : "bg-muted-foreground")}
            animate={!active && !reduce ? { opacity: [0.2, 0.8, 0.2] } : { opacity: 1 }}
            transition={!active && !reduce ? { repeat: Infinity, duration: 1.6, delay: dot * 0.18 } : UI_REDUCED_MOTION}
          />
        ))}
      </div>
    </div>
  );
  return (
    <m.section
      initial={{ opacity: 0, y: reduce ? 0 : 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduce ? UI_REDUCED_MOTION : UI_SPRING}
      className="flex flex-col items-center gap-4 pb-4 text-center"
    >
      <div className="mb-1 flex items-center justify-center gap-3" aria-hidden>
        {side(false)}
        <div className="relative grid size-15 place-items-center rounded-2xl bg-app-icon shadow-lg inset-ring-1 inset-ring-silver-from/15">
          <LogoMark className="size-9" />
          <m.span
            key={active ? "used" : "pending"}
            initial={{ opacity: 0, scale: reduce ? 1 : 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={reduce ? UI_REDUCED_MOTION : UI_SPRING}
            className={cn(
              "absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full ring-[3px] ring-background",
              active ? "bg-success text-background" : "bg-folder-yellow text-app-icon",
            )}
          >
            <HugeiconsIcon icon={active ? Tick02Icon : Clock01Icon} size={15} strokeWidth={active ? 2.5 : 1.9} />
          </m.span>
        </div>
        {side(true)}
      </div>
      <div className="flex max-w-sm flex-col gap-1.5" role="status">
        <h2 className="text-xl font-semibold tracking-tight">
          {t(active ? "setup.guide.success" : "setup.guide.waiting")}
        </h2>
        {!active && !isError && (
          <p className="text-[13px] leading-relaxed text-balance text-muted-foreground">{t("setup.guide.waitBody")}</p>
        )}
      </div>
      <Button variant="glass" onClick={() => (isError ? void refetch() : onStart(!active))}>
        <HugeiconsIcon icon={active ? PlusSignIcon : RefreshIcon} strokeWidth={1.7} />
        {t(active ? "setup.guide.another" : "setup.guide.retry")}
      </Button>
    </m.section>
  );
}
