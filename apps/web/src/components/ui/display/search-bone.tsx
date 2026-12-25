import { Skeleton } from "@/components/ui/display/skeleton";
import { cn } from "@/lib/utils";

interface SearchBoneProps {
  className?: string;
}

export function SearchBone({ className }: SearchBoneProps) {
  return <Skeleton aria-hidden className={cn("h-11 w-full rounded-lg bg-muted/60 sm:h-9", className)} />;
}
