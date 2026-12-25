import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { TextBone } from "@/components/ui/display/text-bone";
import { cn } from "@/lib/utils";

export function UsageRowsSkeleton() {
  return (
    <ul className="flex flex-col gap-0.5">
      {BONE_WIDTHS.map(({ title }) => (
        <li key={title} className="flex min-h-11 items-center gap-3">
          <Skeleton className="size-7 shrink-0 rounded-md" />
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <TextBone className={cn("text-[12px]", title)} />
            <Skeleton className="h-1 rounded-full" />
          </span>
          <TextBone className="w-10 text-[12px]" />
        </li>
      ))}
    </ul>
  );
}
