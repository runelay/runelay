import { ButtonBone } from "@/components/ui/display/button-bone";
import { CardRowsSkeleton } from "@/components/ui/display/card-rows-skeleton";
import { IconBone } from "@/components/ui/display/icon-bone";
import { PageHeader } from "@/components/ui/display/page-header";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { useT } from "@/lib/i18n";

export function PoliciesSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex max-w-2xl flex-col gap-5">
      <PageHeader
        title={t("policies.title")}
        description={t("policies.description")}
        actions={<ButtonBone label={t("policies.newPolicy")} />}
      />
      <CardRowsSkeleton
        textClassName="gap-0.5"
        trailing={
          <div className="flex items-center gap-3">
            <IconBone />
            <IconBone />
            <IconBone />
            <IconBone />
            <Skeleton className="h-6 w-10 rounded-full" />
          </div>
        }
      />
    </SkeletonScreen>
  );
}
