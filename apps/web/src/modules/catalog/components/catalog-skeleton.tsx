import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { cn } from "@/lib/utils";

const SECTIONS = ["w-28", "w-36", "w-24"];

export function CatalogSkeleton() {
  return (
    <SkeletonScreen className="-mx-3 flex flex-col gap-5">
      <div className="px-3">
        <div className="flex flex-col gap-4 rounded-2xl bg-muted/50 p-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            <Skeleton className="size-12 shrink-0 rounded-xl" />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <TextBone className="w-36 text-[15px]" />
              <TextBone className="w-full max-w-lg text-[13px]" />
            </div>
          </div>
          <Skeleton className="h-8 w-20 self-end rounded-lg sm:self-auto" />
        </div>
      </div>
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
