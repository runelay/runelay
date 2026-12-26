import { useSearch } from "@tanstack/react-router";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { PageHeader } from "@/components/ui/display/page-header";
import { SearchBone } from "@/components/ui/display/search-bone";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { useT } from "@/lib/i18n";
import { CONNECTOR_TITLE } from "@/modules/catalog/constants/catalog.constants";
import { SourceListSkeleton } from "@/modules/sources/components/source-list-skeleton";
import { CatalogSkeleton } from "./catalog-skeleton";

export function ConnectorsSkeleton() {
  const t = useT();
  const { tab } = useSearch({ strict: false });
  const installed = tab === "installed";

  return (
    <SkeletonScreen className="flex flex-col gap-5">
      <PageHeader
        title={t(CONNECTOR_TITLE[installed ? "installed" : "catalog"])}
        description={t("catalog.description")}
        actions={
          <div className="flex items-center gap-2">
            <IconBone />
            <ButtonBone label={t("catalog.add")} className="pr-7" />
          </div>
        }
      />
      {!installed && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchBone />
          <SearchBone className="sm:w-60 sm:shrink-0" />
        </div>
      )}
      {installed ? <SourceListSkeleton /> : <CatalogSkeleton />}
    </SkeletonScreen>
  );
}
