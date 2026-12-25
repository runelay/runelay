import { m } from "motion/react";
import { type ReactNode, useState } from "react";
import { skeletonOnScreen } from "@/components/ui/display/skeleton-fade";

interface StaggerInProps {
  children: ReactNode;
  className?: string;
  gap?: number;
}

export function StaggerIn({ children, className, gap = 0.1 }: StaggerInProps) {
  const [covered] = useState(skeletonOnScreen);

  return (
    <m.div
      className={className}
      initial={covered ? false : "hidden"}
      animate="visible"
      variants={{ visible: { transition: { staggerChildren: gap } } }}
    >
      {children}
    </m.div>
  );
}
