import { cn } from "@/lib/utils";
import { segmentedPill, segmentedTrack } from "./segmented";
import { Skeleton } from "./skeleton";
import { TextBone } from "./text-bone";

interface SegmentedBoneProps {
  labels: string[];
  icons?: boolean;
  className?: string;
}

export function SegmentedBone({ labels, icons = false, className }: SegmentedBoneProps) {
  return (
    <div
      aria-hidden
      className={cn("flex min-h-11 w-fit max-w-full gap-0.5 overflow-hidden sm:min-h-9", segmentedTrack, className)}
    >
      {labels.map((label, index) => (
        <span
          key={label}
          className={cn(
            "flex shrink-0 items-center gap-1.5 px-3 text-[13px] font-medium",
            index === 0 && segmentedPill,
          )}
        >
          {icons && <Skeleton className="size-[15px] rounded-sm" />}
          <TextBone>{label}</TextBone>
        </span>
      ))}
    </div>
  );
}
