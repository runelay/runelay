import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";

interface SecretRequestSwapProps {
  state: string;
  children: ReactNode;
}

const FADE = { duration: 0.15, ease: [0.2, 0, 0, 1] } as const;

export function SecretRequestSwap({ state, children }: SecretRequestSwapProps) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.div key={state} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE}>
        {children}
      </m.div>
    </AnimatePresence>
  );
}
