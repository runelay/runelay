import { CardRowsSkeleton } from "./card-rows-skeleton";
import { SkeletonScreen } from "./skeleton-screen";
import { TextBone } from "./text-bone";

export function ListSkeleton() {
  return (
    <SkeletonScreen className="flex flex-col gap-5">
      <div className="flex flex-col gap-0.5">
        <TextBone className="w-36 text-lg" />
        <TextBone className="min-h-5 w-60 text-[13px]" />
      </div>
      <CardRowsSkeleton />
    </SkeletonScreen>
  );
}
