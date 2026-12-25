import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "./skeleton";

interface TextBoneProps {
  children?: ReactNode;
  className?: string;
}

export function TextBone({ children, className }: TextBoneProps) {
  return (
    <span aria-hidden className={cn("relative block h-[1lh] w-fit max-w-full", className)}>
      {children && <span className="invisible block truncate">{children}</span>}
      <Skeleton className="absolute inset-x-0 top-1/2 h-[0.72em] -translate-y-1/2 rounded-sm" />
    </span>
  );
}
