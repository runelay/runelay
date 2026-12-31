import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { cn } from "@/lib/utils";

interface FilterChipProps {
  removeLabel: string;
  leading?: ReactNode;
  children: ReactNode;
  onRemove: () => void;
  className?: string;
}

export function FilterChip({ removeLabel, leading, children, onRemove, className }: FilterChipProps) {
  return (
    <m.li
      layout
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.12 } }}
      transition={{ ...UI_SPRING, mass: 0.7 }}
      className="max-w-full"
    >
      <button
        type="button"
        aria-label={removeLabel}
        onClick={onRemove}
        className={cn(
          "flex min-h-7 max-w-full items-center gap-1.5 rounded-full bg-foreground/5 px-2 text-[12px] font-medium outline-none transition-[background-color,scale] duration-200 hover:bg-foreground/8 active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-ring/30 pointer-coarse:min-h-11",
          className,
        )}
      >
        {leading}
        {children}
        <HugeiconsIcon icon={Cancel01Icon} size={12} strokeWidth={1.8} className="shrink-0 text-muted-foreground" />
      </button>
    </m.li>
  );
}
