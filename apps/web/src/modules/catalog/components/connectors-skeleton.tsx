import { useSearch } from "@tanstack/react-router";
import { useMobileAction } from "@/components/layout/mobile-create-button";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { PageActions, PageHeader } from "@/components/ui/display/page-header";
import { SearchBone } from "@/components/ui/display/search-bone";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { useT } from "@/lib/i18n";
import { CONNECTOR_TITLE } from "@/modules/catalog/constants/catalog.constants";
import { SourceListSkeleton } from "@/modules/sources/components/source-list-skeleton";
import { CatalogSkeleton } from "./catalog-skeleton";

export function ConnectorsSkeleton() {
  const t = useT();
  const { mobile } = useMobileAction();
  const { tab } = useSearch({ strict: false });
  const installed = tab === "installed";

  return (
    <SkeletonScreen data-mobile-tools className="flex flex-col gap-5">
      <PageHeader
        title={t(CONNECTOR_TITLE[installed ? "installed" : "catalog"])}
        description={t("catalog.description")}
        actions={
          !mobile && (
            <PageActions className="flex items-center gap-2">
              <IconBone />
              <ButtonBone label={t("catalog.add")} className="pr-7" />
            </PageActions>
          )
        }
      />
      {!installed && (
        <div data-mobile-filters className="flex flex-col gap-2 sm:flex-row">
          <SearchBone />
          {!mobile && <SearchBone className="sm:w-60 sm:shrink-0" />}
        </div>
      )}
      {installed ? <SourceListSkeleton /> : <CatalogSkeleton />}
    </SkeletonScreen>
  );
}
