import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { cn } from "@/lib/utils";

export function SecretRowsSkeleton() {
  return (
    <SkeletonScreen className="flex flex-col gap-px">
      <div className="flex h-8 items-center pt-1.5 pl-2 text-[11px]">
        <TextBone className="w-16" />
      </div>
      {BONE_WIDTHS.map(({ title }) => (
        <div key={title} className="flex min-h-13 items-center gap-2.5 px-2 py-1.5 sm:min-h-11">
          <Skeleton className="size-7.5 shrink-0 rounded-md" />
          <div className="flex min-w-0 flex-1 flex-col">
            <TextBone className={cn("text-[13px] leading-[17px]", title)} />
            <TextBone className="w-20 text-[11.5px] leading-[15px]" />
          </div>
        </div>
      ))}
    </SkeletonScreen>
  );
}
