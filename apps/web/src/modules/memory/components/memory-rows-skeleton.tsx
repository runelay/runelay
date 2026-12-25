import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { cn } from "@/lib/utils";

const ROWS = ["first", "second"];

export function MemoryRowsSkeleton() {
  return (
    <SkeletonScreen className="-mx-3 flex flex-col">
      {ROWS.map((row) =>
        BONE_WIDTHS.map(({ title, detail }) => (
          <div
            key={row + title}
            className="flex min-h-16 flex-col gap-1 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-4"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex items-center gap-2 text-[13px]">
                <TextBone className={title} />
                <Skeleton className="h-4 w-14 rounded-full" />
              </span>
              <TextBone className={cn("text-[12px]", detail)} />
            </div>
            <div className="flex shrink-0 items-center gap-3 text-[12px]">
              <TextBone className="w-6" />
              <TextBone className="w-6" />
              <TextBone className="ml-2 w-18" />
            </div>
          </div>
        )),
      )}
    </SkeletonScreen>
  );
}
