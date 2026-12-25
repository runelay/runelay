import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { cn } from "@/lib/utils";

const ROWS = ["first", "second"];

export function SkillRowsSkeleton() {
  return (
    <SkeletonScreen className="-mx-3 grid gap-x-2 md:grid-cols-2">
      {ROWS.map((row) =>
        BONE_WIDTHS.map(({ title, detail }) => (
          <div key={row + title} className="flex min-h-16 min-w-0 items-start gap-3 px-3 py-3">
            <Skeleton className="size-9 shrink-0 rounded-lg" />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <TextBone className={cn("text-[13px]", title)} />
              <div className="text-[12px]">
                <TextBone className="w-full" />
                <TextBone className={detail} />
              </div>
            </div>
            <Skeleton className="mt-1.5 h-6 w-10 shrink-0 rounded-full" />
          </div>
        )),
      )}
    </SkeletonScreen>
  );
}
