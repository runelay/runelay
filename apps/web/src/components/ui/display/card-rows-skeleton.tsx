import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BONE_WIDTHS } from "./skeleton.constants";
import { TextBone } from "./text-bone";

interface CardRowsSkeletonProps {
  below?: ReactNode;
  trailing?: ReactNode;
  textClassName?: string;
}

export function CardRowsSkeleton({ below, trailing, textClassName }: CardRowsSkeletonProps) {
  return (
    <ul className="flex flex-col gap-2">
      {BONE_WIDTHS.map(({ title, detail }) => (
        <li key={title} className="flex items-center gap-3 rounded-xl bg-card p-4 shadow-xs">
          <div className={cn("flex min-w-0 flex-1 flex-col", textClassName)}>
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
