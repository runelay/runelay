import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { m } from "motion/react";
import { type ReactNode, useId, useState } from "react";
import { AnimatedHeight } from "@/components/layout/animated-height";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

interface HealthGroupProps {
  label: string;
  count: number;
  tone?: "default" | "warning" | "destructive";
  children: ReactNode;
}

export function HealthGroup({ label, count, tone = "default", children }: HealthGroupProps) {
  const [open, setOpen] = useState(false);
  const contentId = useId();

  return (
    <div className="flex flex-col">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={contentId}
        className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-left text-[13px] outline-none transition-colors duration-200 hover:bg-foreground/[0.04] focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset lg:min-h-9"
      >
        <span className="flex-1 font-medium">{label}</span>
        <span
          className={cn(
            "font-semibold tabular-nums",
            tone === "warning" && "text-warning",
            tone === "destructive" && "text-destructive",
          )}
        >
          {formatNumber(count)}
        </span>
        <m.span
          initial={false}
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
          className="flex text-muted-foreground"
        >
          <HugeiconsIcon icon={ArrowDown01Icon} size={14} strokeWidth={1.8} aria-hidden />
        </m.span>
      </button>
      <AnimatedHeight>
        {open && (
          <ul
            id={contentId}
            className="flex max-h-72 flex-col gap-0.5 overflow-y-auto overscroll-contain pt-0.5 pb-2 pl-2"
          >
            {children}
          </ul>
        )}
      </AnimatedHeight>
    </div>
  );
}
