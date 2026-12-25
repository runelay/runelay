import { ButtonBone } from "@/components/ui/display/button-bone";
import { PageHeader } from "@/components/ui/display/page-header";
import { SearchBone } from "@/components/ui/display/search-bone";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { MemberRowsSkeleton } from "./member-rows-skeleton";

export function MembersSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex flex-col gap-5">
      <PageHeader
        title={t("teams.members.title")}
        description={<TextBone wrap>{t("teams.members.description", { name: "runelay" })}</TextBone>}
        actions={<ButtonBone label={t("teams.members.invite")} />}
      />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchBone className="sm:max-w-xs" />
        <SearchBone className="sm:w-44" />
      </div>
      <MemberRowsSkeleton />
    </SkeletonScreen>
  );
}
