import { Activity01Icon, ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useId, useState } from "react";
import { AnimatedHeight } from "@/components/layout/animated-height";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { MemoryHealthRows } from "./memory-health-rows";

export function MemoryHealthDisclosure() {
  const t = useT();
  const contentId = useId();
  const [open, setOpen] = useState(false);

  return (
    <section className="rounded-xl bg-muted/60 p-1 dark:bg-card">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset"
      >
        <HugeiconsIcon
          icon={Activity01Icon}
          size={16}
          strokeWidth={1.7}
          className="text-muted-foreground"
          aria-hidden
        />
        <span className="flex-1">{t("memory.health.title")}</span>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={14}
          strokeWidth={1.8}
          aria-hidden
          className={cn(
            "text-muted-foreground transition-transform duration-200 motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      <div id={contentId}>
        <AnimatedHeight>
          {open && (
            <div className="rounded-lg bg-background p-1.5 shadow-xs dark:bg-muted/40">
              <MemoryHealthRows />
            </div>
          )}
        </AnimatedHeight>
      </div>
    </section>
  );
}
