import { useState } from "react";
import { cn } from "@/lib/utils";

const STROKE = 2;

interface WaitRingProps {
  until: number;
  total: number;
  size: number;
  radius: number;
  className?: string;
}

export function WaitRing({ until, total, size, radius, className }: WaitRingProps) {
  const [elapsed] = useState(() => total - (until - Date.now()));
  const shape = {
    x: STROKE / 2,
    y: STROKE / 2,
    width: size - STROKE,
    height: size - STROKE,
    rx: radius - STROKE / 2,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: STROKE,
  };

  return (
    <svg aria-hidden width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={cn("shrink-0", className)}>
      <rect {...shape} opacity={0.18} />
      <rect
        {...shape}
        pathLength={1}
        strokeLinecap="round"
        className="animate-drain motion-reduce:hidden"
        style={{ animationDuration: `${total}ms`, animationDelay: `${-elapsed}ms` }}
      />
    </svg>
  );
}
