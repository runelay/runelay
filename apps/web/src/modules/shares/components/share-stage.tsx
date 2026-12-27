import type { MemoryFolderColor } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo-mark";
import { TILE_CLASS } from "@/components/ui/display/glass-tile";
import { cn } from "@/lib/utils";
import { ShareFooter } from "./share-footer";

interface ShareStageProps {
  color: MemoryFolderColor;
  children: ReactNode;
}

export function ShareStage({ color, children }: ShareStageProps) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col items-center overflow-hidden px-5 pt-[max(2.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pt-[12dvh]">
      <AnimatePresence initial={false}>
        <m.div
          key={color}
          aria-hidden
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6 }}
          className={cn(
            "pointer-events-none absolute -top-48 left-1/2 -z-10 h-130 w-200 -translate-x-1/2 stage-glow sm:-top-28",
            TILE_CLASS[color],
          )}
        />
      </AnimatePresence>
      <div className="mb-8.5 flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-foreground/80">
        <LogoMark className="size-5 [--silver-from:var(--button-top)] [--silver-to:var(--button-bottom)]" />
        runelay
      </div>
      <main className="flex w-full flex-1 flex-col items-center">{children}</main>
      <ShareFooter />
    </div>
  );
}
