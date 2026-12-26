import { PageHeader } from "@/components/ui/display/page-header";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { useT } from "@/lib/i18n";
import { UsagePanelSkeleton } from "./usage-panel-skeleton";

export function UsageSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="@container flex flex-col gap-5">
      <PageHeader title={t("activity.usage.title")} description={t("activity.usage.description")} />
      <UsagePanelSkeleton />
    </SkeletonScreen>
  );
}
