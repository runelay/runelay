import { FilterHorizontalIcon } from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMobileAction } from "@/components/layout/mobile-create-button";
import { FadeIn } from "@/components/ui/display/fade-in";
import { PageHeader } from "@/components/ui/display/page-header";
import { SearchField } from "@/components/ui/form/search-field";
import { Select } from "@/components/ui/form/select";
import { formatNumber } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { getLocale, useLocale } from "@/lib/i18n/locale";
import { type RawSearch, searchEnum, searchString, searchValidator } from "@/lib/search-params";
import { catalogQuery } from "@/modules/catalog/api/catalog.api";
import { CatalogActions } from "@/modules/catalog/components/add-connector-menu";
import { CatalogView } from "@/modules/catalog/components/catalog-view";
import { ConnectorsSkeleton } from "@/modules/catalog/components/connectors-skeleton";
import { InstalledView } from "@/modules/catalog/components/installed-view";
import { CONNECTOR_TITLE } from "@/modules/catalog/constants/catalog.constants";
import { sourcesQuery } from "@/modules/sources/api/sources.api";

const validateSearch = searchValidator((search: RawSearch) => ({
  tab: searchEnum(["catalog", "installed"], search.tab),
  query: searchString(search.query),
  section: searchString(search.section),
}));

export const Route = createFileRoute("/_app/connectors/")({
  validateSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps: { tab = "catalog", query, section } }) => {
    if (tab === "catalog") void context.queryClient.prefetchQuery(catalogQuery(getLocale(), query, section));
    else void context.queryClient.prefetchQuery(sourcesQuery);
  },
  pendingComponent: ConnectorsSkeleton,
  component: ConnectorsPage,
});

function ConnectorsPage() {
  const t = useT();
  const { mobile } = useMobileAction();
  const { tab = "catalog", query, section } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: types = [] } = useQuery({
    ...catalogQuery(useLocale()),
    enabled: tab === "catalog",
    select: (catalog) =>
      catalog.sections.map(({ id, title, total }) => ({ value: id, label: `${title} (${formatNumber(total)})` })),
  });

  return (
    <section data-mobile-tools className="flex flex-col gap-5">
      <PageHeader
        title={t(CONNECTOR_TITLE[tab])}
        description={t("catalog.description")}
        actions={mobile ? undefined : <CatalogActions />}
      />
      {tab === "catalog" && (
        <div data-mobile-filters className={mobile ? "relative" : "flex flex-col gap-2 sm:flex-row"}>
          <SearchField
            className={mobile ? "[&_input]:pr-12" : undefined}
            value={query ?? ""}
            placeholder={t("catalog.search")}
            onSearch={(value) =>
              navigate({ search: (prev) => ({ ...prev, query: value || undefined }), replace: true })
            }
          />
          <div className={mobile ? "absolute right-0 top-1/2 -translate-y-1/2" : "contents"}>
            <Select
              variant={mobile ? "bare" : "field"}
              align={mobile ? "end" : "start"}
              indicator={mobile ? FilterHorizontalIcon : undefined}
              value={section ?? "all"}
              label={
                mobile && section
                  ? `${t("catalog.typeFilter")}: ${types.find((option) => option.value === section)?.label ?? section}`
                  : t("catalog.typeFilter")
              }
              options={[{ value: "all", label: t("catalog.allTypes") }, ...types]}
              onChange={(value) =>
                navigate({
                  search: (prev) => ({ ...prev, section: value === "all" ? undefined : value }),
                  replace: true,
                })
              }
              className={
                mobile ? "w-11 justify-center [&>span]:sr-only [&>svg]:size-4" : "h-11 sm:h-9 sm:w-60 sm:shrink-0"
              }
            />
            {mobile && section && (
              <span
                aria-hidden
                className="pointer-events-none absolute right-2 top-2 size-1.5 rounded-full bg-folder-blue"
              />
            )}
          </div>
        </div>
      )}
      <FadeIn key={tab}>
        {tab === "catalog" ? <CatalogView query={query} section={section} /> : <InstalledView />}
      </FadeIn>
    </section>
  );
}
