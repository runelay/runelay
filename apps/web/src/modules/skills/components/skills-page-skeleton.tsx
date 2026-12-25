import { ButtonBone } from "@/components/ui/display/button-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { PageHeader } from "@/components/ui/display/page-header";
import { SearchBone } from "@/components/ui/display/search-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { SkillRowsSkeleton } from "./skill-rows-skeleton";

export function SkillsPageSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex flex-col gap-5">
      <PageHeader
        title={t("skills.page.title")}
        description={<TextBone wrap>{t.plural("skills.page.total", 10)}</TextBone>}
        actions={
          <div className="flex items-center gap-2">
            <IconBone className="size-9" />
            <ButtonBone label={t("skills.add.action")} />
          </div>
        }
      />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchBone className="sm:max-w-sm" />
        <Skeleton className="h-9 rounded-md bg-muted/60 sm:w-40" />
      </div>
      <SkillRowsSkeleton />
    </SkeletonScreen>
  );
}
