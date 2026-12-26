import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { m, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/action/button";
import { UI_REDUCED_MOTION, UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { AgentChip } from "@/modules/activity/components/agent-chip";

interface SetupDoneProps {
  keys: string[];
  centered?: boolean;
  onNavigate?: () => void;
  children?: ReactNode;
}

export function SetupDone({ keys, centered = false, onNavigate, children }: SetupDoneProps) {
  const t = useT();
  const reduce = useReducedMotion();

  return (
    <m.div
      initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={reduce ? UI_REDUCED_MOTION : UI_SPRING}
      className={cn("flex flex-col gap-3", centered ? "items-center text-center" : "rounded-xl bg-panel p-5")}
    >
      <div className={cn("flex flex-col gap-1.5", centered && "items-center")}>
        <h2 className="text-lg font-semibold tracking-[-0.01em]">{t("setup.done.title")}</h2>
        {keys.length > 0 && (
          <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1", centered && "justify-center")}>
            <span className="text-[13px] text-muted-foreground">{t("setup.done.using")}</span>
            {keys.map((name) => (
              <AgentChip key={name} name={name} seed={name} />
            ))}
          </div>
        )}
        <p className="text-[13px] text-pretty text-foreground">{t("setup.done.tryIt")}</p>
      </div>
      <div className={cn("flex w-full flex-wrap gap-2", centered && "justify-center")}>
        <Link
          to="/overview"
          onClick={onNavigate}
          className={buttonVariants({ className: cn("cursor-pointer", centered && "flex-1") })}
        >
          {t("setup.done.overview")}
          <HugeiconsIcon icon={ArrowRight02Icon} strokeWidth={1.8} />
        </Link>
        {children}
      </div>
    </m.div>
  );
}
