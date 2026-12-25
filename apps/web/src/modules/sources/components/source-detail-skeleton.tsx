import { BackBone } from "@/components/ui/display/back-bone";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { SearchBone } from "@/components/ui/display/search-bone";
import { SegmentedBone } from "@/components/ui/display/segmented-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { SourceToolRowsSkeleton } from "./source-tool-rows-skeleton";

const ACCESS = ["sources.toolList.all", "sources.toolList.read", "sources.toolList.write"] as const;

export function SourceDetailSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex flex-col gap-6">
      <BackBone label={t("sources.back")} />
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Skeleton className="size-9 rounded-lg" />
          <div className="flex min-w-0 flex-col">
            <TextBone className="w-36 text-lg" />
            <TextBone className="w-24 text-[13px]" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ButtonBone label={t("sources.panel.settings")} />
          <IconBone />
        </div>
      </header>
      <section className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="text-sm font-semibold">{t("teams.context.title")}</h2>
          <p className="text-[12px] text-pretty text-muted-foreground">{t("teams.context.description")}</p>
        </div>
        <ButtonBone label={t("teams.context.link")} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">{t("sources.toolList.title")}</h2>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <SegmentedBone labels={ACCESS.map((access) => `${t(access)} 00`)} />
          <SearchBone className="sm:max-w-64" />
        </div>
        <SourceToolRowsSkeleton />
      </section>
    </SkeletonScreen>
  );
}
