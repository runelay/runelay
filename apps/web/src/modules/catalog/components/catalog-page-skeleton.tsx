import { BackBone } from "@/components/ui/display/back-bone";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import type { CatalogFilter } from "@/modules/catalog/api/catalog.api";
import { CatalogSkeleton } from "./catalog-skeleton";

interface CatalogPageSkeletonProps {
  filter: CatalogFilter;
}

export function CatalogPageSkeleton({ filter: { query, category, section } }: CatalogPageSkeletonProps) {
  const t = useT();

  if (query || category || section)
    return (
      <SkeletonScreen className="-mx-3 flex flex-col gap-5">
        <div className="flex min-h-7 items-center justify-between px-3">
          <BackBone label={t("catalog.title.catalog")} />
          <TextBone className="w-20 text-[12px]" />
        </div>
        <CatalogSkeleton titled={!section} rows={12} />
      </SkeletonScreen>
    );

  return (
    <SkeletonScreen className="-mx-3 flex flex-col gap-6">
      <CatalogSkeleton titled rows={9} />
      <CatalogSkeleton titled />
    </SkeletonScreen>
  );
}
