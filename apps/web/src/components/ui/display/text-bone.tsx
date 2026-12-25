import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "./skeleton";

interface TextBoneProps {
  children?: ReactNode;
  wrap?: boolean;
  className?: string;
}

export function TextBone({ children, wrap = false, className }: TextBoneProps) {
  return (
    <span aria-hidden className={cn("relative block w-fit max-w-full", wrap ? "min-h-[1lh]" : "h-[1lh]", className)}>
      {children && <span className={cn("invisible block", wrap ? "text-pretty" : "truncate")}>{children}</span>}
      <Skeleton
        className={cn("absolute inset-x-0 h-[0.72em] -translate-y-1/2 rounded-sm", wrap ? "top-[0.5lh]" : "top-1/2")}
      />
    </span>
  );
}
