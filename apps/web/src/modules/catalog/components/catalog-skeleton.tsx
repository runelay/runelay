import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { cn } from "@/lib/utils";

const SECTIONS = ["w-28", "w-36", "w-24"];

export function CatalogSkeleton() {
  return (
    <SkeletonScreen className="-mx-3 flex flex-col gap-5">
      {SECTIONS.map((width) => (
        <div key={width} className="flex flex-col gap-1">
          <div className="px-3 py-1 text-[13px]">
            <TextBone className={width} />
          </div>
          <div className="grid gap-x-2 md:grid-cols-2">
            {BONE_WIDTHS.map(({ title, detail }) => (
              <div key={title} className="flex min-h-16 items-center gap-3 px-3 py-2.5">
                <Skeleton className="size-9 rounded-lg" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <TextBone className={cn("text-[13px]", title)} />
                  <TextBone className={cn("text-[12px]", detail)} />
                </div>
                <Skeleton className="size-8 rounded-lg" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </SkeletonScreen>
  );
}
