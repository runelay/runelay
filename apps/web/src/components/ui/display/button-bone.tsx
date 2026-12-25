import { cn } from "@/lib/utils";
import { Skeleton } from "./skeleton";
import { TextBone } from "./text-bone";

interface ButtonBoneProps {
  label: string;
  ghost?: boolean;
  className?: string;
}

const SIZE = "flex h-8 w-fit shrink-0 items-center rounded-lg pr-2.5 pl-8 text-[13px] font-medium whitespace-nowrap";

export function ButtonBone({ label, ghost = false, className }: ButtonBoneProps) {
  if (ghost)
    return (
      <span className={cn(SIZE, className)}>
        <TextBone>{label}</TextBone>
      </span>
    );

  return (
    <Skeleton aria-hidden className={cn(SIZE, className)}>
      <span className="invisible">{label}</span>
    </Skeleton>
  );
}
