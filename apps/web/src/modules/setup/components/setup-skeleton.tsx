import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";

export function SetupSkeleton() {
  return (
    <SkeletonScreen className="mx-auto w-full max-w-xl pt-[clamp(1rem,10vh,7rem)]">
      <div className="flex flex-col gap-4 rounded-xl bg-panel p-6">
        <Skeleton className="h-6 w-1/4" />
        <Skeleton className="h-7 w-3/4" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="mt-2 h-10 w-40 self-end" />
      </div>
    </SkeletonScreen>
  );
}
