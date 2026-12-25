import { cn } from "@/lib/utils";
import { segmentedPill, segmentedTrack } from "./segmented";
import { Skeleton } from "./skeleton";
import { TextBone } from "./text-bone";

interface SegmentedBoneProps {
  labels: string[];
  icons?: boolean;
  active?: number;
  fullWidth?: boolean;
  className?: string;
}

export function SegmentedBone({ labels, icons = false, active = 0, fullWidth = false, className }: SegmentedBoneProps) {
  return (
    <div
      aria-hidden
      className={cn(
        "min-h-11 max-w-full gap-0.5 overflow-hidden sm:min-h-9",
        fullWidth ? "grid w-full grid-flow-col auto-cols-fr" : "flex w-fit",
        segmentedTrack,
        className,
      )}
    >
      {labels.map((label, index) => (
        <span
          key={label}
          className={cn(
            "flex shrink-0 items-center gap-1.5 px-3 text-[13px] font-medium",
            fullWidth && "min-w-0 justify-center",
            index === active && segmentedPill,
          )}
        >
          {icons && <Skeleton className="size-[15px] rounded-sm" />}
          <TextBone>{label}</TextBone>
        </span>
      ))}
    </div>
  );
}
