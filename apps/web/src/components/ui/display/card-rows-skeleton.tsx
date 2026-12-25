import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BONE_WIDTHS } from "./skeleton.constants";
import { TextBone } from "./text-bone";

interface CardRowsSkeletonProps {
  leading?: ReactNode;
  below?: ReactNode;
  trailing?: ReactNode;
  className?: string;
}

export function CardRowsSkeleton({ leading, below, trailing, className }: CardRowsSkeletonProps) {
  return (
    <ul className="flex flex-col gap-2">
      {BONE_WIDTHS.map(({ title, detail }) => (
        <li key={title} className={cn("flex items-center gap-3 rounded-xl bg-muted/60 p-4 dark:bg-card", className)}>
          {leading}
          <div className="flex min-w-0 flex-1 flex-col">
            <TextBone className={cn("text-sm", title)} />
            <TextBone className={cn("text-xs", detail)} />
            {below}
          </div>
          {trailing}
        </li>
      ))}
    </ul>
  );
}
