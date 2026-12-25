import { m } from "motion/react";
import { type ReactNode, useState } from "react";
import { skeletonOnScreen } from "./skeleton-fade";

interface FadeInProps {
  children: ReactNode;
  className?: string;
}

export function FadeIn({ children, className }: FadeInProps) {
  const [covered] = useState(skeletonOnScreen);

  return (
    <m.div
      initial={covered ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}
      className={className}
    >
      {children}
    </m.div>
  );
}
