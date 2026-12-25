import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { cn } from "@/lib/utils";

const bonesOf = (rows: number) =>
  Array.from({ length: rows }, (_, key) => ({ key, ...(BONE_WIDTHS[key % BONE_WIDTHS.length] ?? BONE_WIDTHS[0]) }));

interface CatalogSkeletonProps {
  titled?: boolean;
  rows?: number;
}

export function CatalogSkeleton({ titled = false, rows = BONE_WIDTHS.length }: CatalogSkeletonProps) {
  return (
    <SkeletonScreen className="flex flex-col gap-1">
      {titled && (
        <div className="flex min-h-7 items-center px-3 text-[13px]">
          <TextBone className="w-36" />
        </div>
      )}
      <div className="grid gap-x-2 md:grid-cols-2">
        {bonesOf(rows).map(({ key, title, detail }) => (
          <div key={key} className="flex min-h-16 min-w-0 items-center gap-3 px-3 py-2.5">
            <Skeleton className="size-9 shrink-0 rounded-lg" />
            <div className="flex min-w-0 flex-1 flex-col">
              <TextBone className={cn("text-[13px]", title)} />
              <TextBone className={cn("text-[12px]", detail)} />
            </div>
            <Skeleton className="size-8 shrink-0 rounded-lg" />
          </div>
        ))}
      </div>
    </SkeletonScreen>
  );
}
