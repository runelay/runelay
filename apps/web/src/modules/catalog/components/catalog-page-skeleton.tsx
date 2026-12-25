import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { CatalogSkeleton } from "./catalog-skeleton";

interface CatalogPageSkeletonProps {
  preview: boolean;
}

export function CatalogPageSkeleton({ preview }: CatalogPageSkeletonProps) {
  return (
    <SkeletonScreen className="-mx-3 flex flex-col gap-6">
      {preview && (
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
      )}
      <CatalogSkeleton titled />
      <CatalogSkeleton titled />
    </SkeletonScreen>
  );
}
