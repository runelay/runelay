import { useSearch } from "@tanstack/react-router";
import { PageHeader } from "@/components/ui/display/page-header";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { useT } from "@/lib/i18n";
import { usageSearchOf } from "@/modules/activity/utils/activity-search";
import { usageDescription } from "@/modules/activity/utils/usage-description";
import { InsightsSkeleton } from "@/modules/knowledge/insights-skeleton";
import { UsagePanelSkeleton } from "./usage-panel-skeleton";

export function UsageSkeleton() {
  const t = useT();
  const search = usageSearchOf(useSearch({ strict: false }));

  return (
    <SkeletonScreen className="@container flex flex-col gap-5">
      <PageHeader title={t("activity.usage.title")} description={t(usageDescription(search))} />
      {search.view === "insights" ? <InsightsSkeleton /> : <UsagePanelSkeleton />}
    </SkeletonScreen>
  );
}
