import { PageHeader } from "@/components/ui/display/page-header";
import { SegmentedBone } from "@/components/ui/display/segmented-bone";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { useT } from "@/lib/i18n";
import { ApprovalRowsSkeleton } from "./approval-rows-skeleton";

export function ApprovalsSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex max-w-2xl flex-col gap-5">
      <PageHeader title={t("approvals.title")} description={t("approvals.description")} />
      <SegmentedBone labels={[t("approvals.tabs.pending"), t("approvals.tabs.history")]} />
      <ApprovalRowsSkeleton />
    </SkeletonScreen>
  );
}
