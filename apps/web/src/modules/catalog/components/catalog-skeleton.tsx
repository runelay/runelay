import { Skeleton } from "@/components/ui/display/skeleton";

interface CatalogSkeletonProps {
  rows?: number;
  titled?: boolean;
}

export function CatalogSkeleton({ rows = 6, titled = false }: CatalogSkeletonProps) {
  return (
    <div className="flex flex-col gap-1" aria-busy="true">
      {titled && <Skeleton className="mx-3 my-1.5 h-4 w-36" />}
      <div className="grid gap-x-2 md:grid-cols-2">
        {Array.from({ length: rows }, (_, row) => row).map((row) => (
          <div key={row} className="flex min-h-16 items-center gap-3 px-3 py-2.5">
            <Skeleton className="size-9 shrink-0 rounded-lg" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-3 w-4/5 bg-muted/60" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
