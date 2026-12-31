import { HealthFrame } from "./health-frame";
import { MemoryHealthRowsSkeleton } from "./memory-health-rows-skeleton";

export function MemoryHealthSkeleton() {
  return (
    <HealthFrame>
      <MemoryHealthRowsSkeleton />
    </HealthFrame>
  );
}
