import { useMobileAction } from "@/components/layout/mobile-create-button";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { SearchBone } from "@/components/ui/display/search-bone";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { ContextHeader } from "@/modules/memory/components/context-header";
import { ContextRowsSkeleton } from "@/modules/memory/components/context-rows-skeleton";

export function SkillsPageSkeleton() {
  const t = useT();
  const { mobile } = useMobileAction();

  return (
    <SkeletonScreen className="flex flex-col gap-3 lg:gap-5">
      <ContextHeader title={t("skills.page.title")} count={<TextBone className="w-6 text-[13px]" />}>
        <IconBone className="size-9" />
        {!mobile && <ButtonBone label={t("skills.add.action")} />}
      </ContextHeader>
      <div data-mobile-filters className="flex items-center gap-2">
        <SearchBone className="min-w-0 flex-1" />
        <IconBone className="size-11 sm:size-9" />
        <IconBone className="size-11 sm:size-9" />
      </div>
      <ContextRowsSkeleton toggles />
    </SkeletonScreen>
  );
}
