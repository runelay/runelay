import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { cn } from "@/lib/utils";

const ROWS = [
  ...BONE_WIDTHS,
  ...BONE_WIDTHS.map(({ title }, index) => ({ title, detail: BONE_WIDTHS[5 - index]?.detail })),
];

export function ActivityRowsSkeleton() {
  return (
    <SkeletonScreen className="flex flex-col rounded-xl bg-muted/60 p-1 dark:bg-card">
      <div className="flex min-h-8 items-center justify-between px-2.5 text-[12px]">
        <TextBone className="w-24" />
        <TextBone className="w-5" />
      </div>
      <ul className="flex flex-col rounded-lg bg-background p-1 shadow-xs dark:bg-muted/40">
        {ROWS.map(({ title, detail }) => (
          <li
            key={title + detail}
            className="grid min-h-11 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-3 py-2 sm:grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_120px_64px]"
          >
            <Skeleton className="size-5 rounded-[5px]" />
            <TextBone className={cn("text-[12.5px]", detail)} />
            <div className="col-start-2 row-start-2 flex items-center gap-1.5 text-[12px] sm:col-start-auto sm:row-start-auto">
              <Skeleton className="size-3.5 rounded-full" />
              <TextBone className={title} />
            </div>
            <div className="hidden items-center gap-2 sm:flex">
              <Skeleton className="h-1 flex-1 rounded-full" />
              <TextBone className="ml-4 w-10 text-[12px]" />
            </div>
            <TextBone className="row-span-2 ml-auto w-9 self-center text-[12px] sm:row-span-1" />
          </li>
        ))}
      </ul>
    </SkeletonScreen>
  );
}
