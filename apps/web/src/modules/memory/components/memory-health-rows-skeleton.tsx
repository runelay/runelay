import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { useT } from "@/lib/i18n";
import { HealthRowSkeleton } from "./health-row-skeleton";

export function MemoryHealthRowsSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex flex-col">
      <HealthRowSkeleton label={t("memory.view.conflicts")} />
      <HealthRowSkeleton label={t("memory.health.isolated")} />
    </SkeletonScreen>
  );
}
