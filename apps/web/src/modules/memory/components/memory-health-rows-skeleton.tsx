import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";

const ROWS = ["w-40", "w-28", "w-24"];

export function MemoryHealthRowsSkeleton() {
  return (
    <SkeletonScreen className="flex flex-col">
      {ROWS.map((width) => (
        <div key={width} className="flex min-h-11 items-center gap-2 px-2 text-[13px] sm:min-h-9">
          <TextBone className={width} />
          <Skeleton className="ml-auto h-5 w-6 rounded-full" />
        </div>
      ))}
    </SkeletonScreen>
  );
}
