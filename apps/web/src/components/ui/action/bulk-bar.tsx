import { m } from "motion/react";
import type { ReactNode } from "react";
import { UI_SPRING } from "@/components/ui/display/spring";

interface BulkBarProps {
  count: string;
  children: ReactNode;
}

export function BulkBar({ count, children }: BulkBarProps) {
  return (
    <m.div
      data-bottom-bar
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.98 }}
      transition={UI_SPRING}
      className="@container pointer-events-none sticky bottom-[calc(1rem+var(--nav-space,0px))] z-10"
    >
      <div className="pointer-events-auto mx-auto flex w-fit max-w-full items-center max-lg:flex-wrap max-lg:justify-center gap-0.5 rounded-xl bg-popover p-1.5 text-popover-foreground shadow-xl @3xl:gap-1">
        <span className="shrink-0 pr-1 pl-2 text-[13px] font-medium whitespace-nowrap tabular-nums @3xl:pr-2">
          {count}
        </span>
        {children}
      </div>
    </m.div>
  );
}
