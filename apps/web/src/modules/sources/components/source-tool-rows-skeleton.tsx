import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";

export function SourceToolRowsSkeleton() {
  return (
    <SkeletonScreen className="-mx-3 flex flex-col gap-0.5">
      {BONE_WIDTHS.map(({ title, detail }) => (
        <div key={title} className="flex min-h-11 items-center gap-4 px-3 py-2">
          <span className="min-w-0 text-[13px] sm:w-56 sm:shrink-0">
            <TextBone className={title} />
          </span>
          <span className="hidden min-w-0 flex-1 text-[12px] sm:block">
            <TextBone className={detail} />
          </span>
          <Skeleton className="ml-auto size-4 rounded-sm" />
        </div>
      ))}
    </SkeletonScreen>
  );
}
