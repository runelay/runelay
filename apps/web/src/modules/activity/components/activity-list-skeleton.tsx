import { Skeleton } from "@/components/ui/display/skeleton";

const PLACEHOLDERS = [0, 1, 2, 3, 4, 5, 6, 7];

export function ActivityListSkeleton() {
  return (
    <div className="flex flex-col gap-1.5" aria-busy="true">
      {PLACEHOLDERS.map((item) => (
        <Skeleton key={item} className="h-11 rounded-lg bg-muted/60" />
      ))}
    </div>
  );
}
