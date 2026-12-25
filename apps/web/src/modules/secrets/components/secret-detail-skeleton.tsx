import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";

export function SecretDetailSkeleton() {
  return (
    <SkeletonScreen className="flex w-full flex-col gap-4 px-4 pt-4 lg:px-5 lg:pt-5">
      <div className="flex items-center gap-3.5">
        <Skeleton className="size-13 rounded-xl" />
        <div className="flex flex-col">
          <TextBone className="w-44 text-base" />
          <TextBone className="w-28 text-xs" />
        </div>
      </div>
      <Skeleton className="h-36 rounded-xl" />
      <Skeleton className="h-24 rounded-xl" />
    </SkeletonScreen>
  );
}
