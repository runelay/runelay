import { CardRowsSkeleton } from "@/components/ui/display/card-rows-skeleton";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";

export function ApprovalRowsSkeleton() {
  return (
    <SkeletonScreen>
      <CardRowsSkeleton
        below={<TextBone className="w-48 text-xs" />}
        trailing={<Skeleton className="h-5.5 w-16 shrink-0 rounded-full" />}
      />
    </SkeletonScreen>
  );
}
