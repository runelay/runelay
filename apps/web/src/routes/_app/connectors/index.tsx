import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { FadeIn } from "@/components/ui/display/fade-in";
import { PageHeader } from "@/components/ui/display/page-header";
import { useT } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n/locale";
import { type RawSearch, searchEnum, searchString, searchValidator } from "@/lib/search-params";
import { catalogQuery } from "@/modules/catalog/api/catalog.api";
import { AddConnectorMenu } from "@/modules/catalog/components/add-connector-menu";
import { CatalogView } from "@/modules/catalog/components/catalog-view";
import { ConnectorsSkeleton } from "@/modules/catalog/components/connectors-skeleton";
import { InstalledView } from "@/modules/catalog/components/installed-view";
import { RefreshSourcesButton } from "@/modules/catalog/components/refresh-sources-button";
import { CONNECTOR_TITLE } from "@/modules/catalog/constants/catalog.constants";
import { sourcesQuery } from "@/modules/sources/api/sources.api";

const validateSearch = searchValidator((search: RawSearch) => ({
  tab: searchEnum(["catalog", "installed"], search.tab),
  query: searchString(search.query),
  category: searchString(search.category),
  section: searchString(search.section),
}));

export const Route = createFileRoute("/_app/connectors/")({
  validateSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps: { tab = "catalog", ...filter } }) => {
    if (tab === "catalog") void context.queryClient.prefetchInfiniteQuery(catalogQuery(filter, getLocale()));
    else void context.queryClient.prefetchQuery(sourcesQuery);
  },
  pendingComponent: ConnectorsSkeleton,
  component: ConnectorsPage,
});

function ConnectorsPage() {
  const t = useT();
  const { tab = "catalog", ...filter } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  return (
    <section className="flex flex-col gap-5">
      <PageHeader
        title={t(CONNECTOR_TITLE[tab])}
        description={t("catalog.description")}
        actions={
          <div className="flex items-center gap-2">
            <RefreshSourcesButton />
            <AddConnectorMenu />
          </div>
        }
      />
      <FadeIn key={tab}>
        {tab === "catalog" ? (
          <CatalogView
            filter={filter}
            onChange={(next) => navigate({ search: (prev) => ({ ...prev, ...next }), replace: true })}
          />
        ) : (
          <InstalledView />
        )}
      </FadeIn>
    </section>
  );
}
