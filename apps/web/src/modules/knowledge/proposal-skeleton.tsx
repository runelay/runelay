import { IconBone } from "@/components/ui/display/icon-bone";
import { PageHeader } from "@/components/ui/display/page-header";
import { SearchBone } from "@/components/ui/display/search-bone";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { LibraryRowsSkeleton } from "./library-rows";

export function ProposalSkeleton() {
  const t = useT();
  return (
    <SkeletonScreen className="flex min-w-0 flex-col gap-2 lg:gap-5">
      <PageHeader title={t("knowledge.proposals")} description={<TextBone className="w-24" />} />
      <div data-mobile-filters className="flex items-center gap-2">
        <SearchBone className="min-w-0 flex-1" />
        <IconBone className="size-11 sm:size-9" />
      </div>
      <LibraryRowsSkeleton />
    </SkeletonScreen>
  );
}
