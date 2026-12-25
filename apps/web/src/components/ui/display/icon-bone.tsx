import { cn } from "@/lib/utils";
import { Skeleton } from "./skeleton";

interface IconBoneProps {
  className?: string;
}

export function IconBone({ className }: IconBoneProps) {
  return (
    <span aria-hidden className={cn("flex size-8 shrink-0 items-center justify-center", className)}>
      <Skeleton className="size-4 rounded-sm" />
    </span>
  );
}
