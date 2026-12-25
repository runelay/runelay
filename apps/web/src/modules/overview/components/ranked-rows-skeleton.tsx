import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { TextBone } from "@/components/ui/display/text-bone";

export function RankedRowsSkeleton() {
  return (
    <ul className="flex flex-col gap-3">
      {BONE_WIDTHS.map(({ title }) => (
        <li key={title} className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-[13px]">
            <Skeleton className="size-5 rounded-[5px]" />
            <TextBone className={title} />
            <TextBone className="ml-auto w-14" />
          </div>
          <Skeleton className="h-1.5 rounded-full" />
        </li>
      ))}
    </ul>
  );
}
