import { Skeleton } from "@/components/ui/display/skeleton";

export function InsightsSkeleton() {
  return (
    <div aria-busy="true" className="grid min-w-0 gap-3">
      <Skeleton className="h-9 w-40 rounded-lg" />
      <div className="grid grid-cols-2 gap-3">
        {[1, 2].map((tile) => (
          <div key={tile} className="@container">
            <Skeleton className="h-53.5 rounded-xl @min-[22.5rem]:h-35" />
          </div>
        ))}
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}
