import { ButtonBone } from "@/components/ui/display/button-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { PageHeader } from "@/components/ui/display/page-header";
import { SearchBone } from "@/components/ui/display/search-bone";
import { SegmentedBone } from "@/components/ui/display/segmented-bone";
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
        description={<TextBone className="w-28" />}
        actions={
          <div className="flex items-center gap-2">
            <IconBone className="size-9" />
            <ButtonBone label={t("skills.add.action")} />
          </div>
        }
      />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchBone className="sm:max-w-sm" />
        <SegmentedBone
          labels={[t("teams.visibility.all"), t("teams.visibility.shared"), t("teams.visibility.private")]}
        />
      </div>
      <SkillRowsSkeleton />
    </SkeletonScreen>
  );
}
