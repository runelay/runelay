import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { cn } from "@/lib/utils";

interface CatalogSkeletonProps {
  titled?: boolean;
}

export function CatalogSkeleton({ titled = false }: CatalogSkeletonProps) {
  return (
    <SkeletonScreen className="flex flex-col gap-1">
      {titled && (
        <div className="flex min-h-7 items-center px-3 text-[13px]">
          <TextBone className="w-36" />
        </div>
      )}
      <div className="grid gap-x-2 md:grid-cols-2">
        {BONE_WIDTHS.map(({ title, detail }) => (
          <div key={title} className="flex min-h-16 items-center gap-3 px-3 py-2.5">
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
