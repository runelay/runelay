import { ButtonBone } from "@/components/ui/display/button-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { PageHeader } from "@/components/ui/display/page-header";
import { SearchBone } from "@/components/ui/display/search-bone";
import { SegmentedBone } from "@/components/ui/display/segmented-bone";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { MemoryHealthSkeleton } from "./memory-health-skeleton";
import { MemoryRowsSkeleton } from "./memory-rows-skeleton";

export function MemoryPageSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex flex-col gap-5">
      <PageHeader
        title={t("memory.titles.all")}
        description={<TextBone className="w-28" />}
        actions={
          <div className="flex items-center gap-2">
            <SegmentedBone icons labels={[t("memory.view.list"), t("memory.view.graph")]} />
            <IconBone className="size-9" />
            <ButtonBone label={t("memory.page.create")} />
          </div>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
        <div className="order-2 flex min-w-0 flex-col gap-4 lg:order-1">
          <div className="flex items-center gap-2">
            <SearchBone className="min-w-0 flex-1" />
            <IconBone className="size-11 sm:size-9" />
            <ButtonBone label={t("teams.bulk.select")} ghost />
          </div>
          <MemoryRowsSkeleton />
        </div>
        <aside className="order-1 lg:order-2">
          <MemoryHealthSkeleton />
        </aside>
      </div>
    </SkeletonScreen>
  );
}
