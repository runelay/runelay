import { m, useReducedMotion } from "motion/react";
import { type ReactNode, useState } from "react";

interface AnimatedHeightProps {
  children: ReactNode;
  instant?: boolean;
}

const RESIZE = { duration: 0.35, ease: [0.22, 1, 0.36, 1] } as const;

export function AnimatedHeight({ children, instant = false }: AnimatedHeightProps) {
  const still = Boolean(useReducedMotion()) || instant;
  const [height, setHeight] = useState<number | "auto">("auto");

  const measure = (node: HTMLDivElement | null) => {
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setHeight(entry.contentRect.height);
    });
    observer.observe(node);
    return () => observer.disconnect();
  };

  return (
    <m.div
      initial={false}
      animate={{ height: instant ? "auto" : height }}
      transition={still ? { duration: 0 } : RESIZE}
      className="overflow-clip"
    >
      <div ref={measure}>{children}</div>
    </m.div>
  );
}
