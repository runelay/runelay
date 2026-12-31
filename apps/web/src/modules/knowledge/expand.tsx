import { AnimatePresence, m, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { UI_REDUCED_MOTION, UI_SPRING } from "@/components/ui/display/spring";

interface ExpandProps {
  open: boolean;
  children: ReactNode;
}

export function Expand({ open, children }: ExpandProps) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {open && (
        <m.div
          initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
          animate={reduced ? { opacity: 1 } : { height: "auto", opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
          transition={reduced ? UI_REDUCED_MOTION : { ...UI_SPRING, bounce: 0 }}
          className="min-w-0 overflow-clip"
        >
          {children}
        </m.div>
      )}
    </AnimatePresence>
  );
}
