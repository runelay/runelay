import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";

export function SecretRequestSkeleton() {
  return (
    <SkeletonScreen className="flex flex-1 items-center justify-center p-5">
      <Skeleton className="h-88 w-full max-w-100 rounded-xl" />
    </SkeletonScreen>
  );
}
