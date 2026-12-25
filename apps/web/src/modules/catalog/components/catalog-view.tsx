import { Alert02Icon, PlugSocketIcon } from "@hugeicons/core-free-icons";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { StaggerIn } from "@/components/layout/stagger-in";
import { StaggerItem } from "@/components/layout/stagger-item";
import { Button } from "@/components/ui/action/button";
import { LoadMoreSentinel } from "@/components/ui/data/load-more-sentinel";
import { EmptyState } from "@/components/ui/display/empty-state";
import { translateError, useT } from "@/lib/i18n";
import { useLocale } from "@/lib/i18n/locale";
import { cn } from "@/lib/utils";
import { type CatalogFilter, catalogQuery } from "@/modules/catalog/api/catalog.api";
import { mergeSections, previewSections } from "@/modules/catalog/utils/catalog-pages";
import { CatalogHeading } from "./catalog-heading";
import { CatalogPageSkeleton } from "./catalog-page-skeleton";
import { CatalogSection } from "./catalog-section";
import { CatalogSkeleton } from "./catalog-skeleton";
import { CatalogToolbar } from "./catalog-toolbar";
import { FeaturedConnectorCard } from "./featured-connector-card";

interface CatalogViewProps {
  filter: CatalogFilter;
  onChange: (next: CatalogFilter) => void;
}

export function CatalogView({ filter, onChange }: CatalogViewProps) {
  const t = useT();
  const locale = useLocale();
  const {
    data,
    error,
    isPending,
    isPlaceholderData,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteQuery({ ...catalogQuery(filter, locale), placeholderData: keepPreviousData });

  const pages = data?.pages ?? [];
  const { query, category, section } = filter;
  const preview = !query && !category && !section;
  const sections = preview ? previewSections(pages) : mergeSections(pages);
  const featured = preview ? sections.flatMap(({ items }) => items.filter((item) => item.featured)) : [];
  const total = pages[0]?.total ?? 0;

  const retry = (action: () => void) => (
    <Button size="sm" variant="glass" loading={isFetching} onClick={action}>
      {t("catalog.retry")}
    </Button>
  );

  return (
    <div className="flex flex-col gap-5">
      <CatalogToolbar
        filter={filter}
        categories={isPending ? undefined : (pages[0]?.categories ?? [])}
        onChange={onChange}
      />
      {isPending ? (
        <CatalogPageSkeleton filter={filter} />
      ) : !data ? (
        <EmptyState
          icon={Alert02Icon}
          title={t("catalog.failed")}
          description={translateError(error)}
          action={retry(() => refetch())}
        />
      ) : (
        <div
          className={cn(
            "-mx-3 flex flex-col gap-5 transition-opacity duration-200",
            isPlaceholderData && "pointer-events-none opacity-60",
          )}
        >
          {!preview && <CatalogHeading title={section && sections[0]?.title} total={total} />}
          {total === 0 ? (
            <div className="px-3">
              <EmptyState
                icon={PlugSocketIcon}
                title={query ? t("catalog.emptyQuery", { query }) : t("catalog.emptyCatalog")}
                description={t("catalog.emptyDescription")}
                action={
                  query &&
                  (category || section) && (
                    <Button
                      size="sm"
                      variant="glass"
                      onClick={() => onChange({ category: undefined, section: undefined })}
                    >
                      {t("catalog.searchEverywhere")}
                    </Button>
                  )
                }
              />
            </div>
          ) : (
            <StaggerIn
              key={`${query ?? ""}:${category ?? ""}:${section ?? ""}`}
              gap={0.06}
              className="flex flex-col gap-6"
            >
              {featured.map((connector) => (
                <StaggerItem key={connector.id} className="px-3">
                  <FeaturedConnectorCard connector={connector} />
                </StaggerItem>
              ))}
              {sections.map((item) => (
                <StaggerItem key={item.id}>
                  <CatalogSection section={item} preview={preview} hideTitle={Boolean(section)} />
                </StaggerItem>
              ))}
            </StaggerIn>
          )}
          {isFetchingNextPage ? (
            <CatalogSkeleton titled={preview} />
          ) : isFetchNextPageError ? (
            <div className="flex justify-center py-2">{retry(() => fetchNextPage())}</div>
          ) : (
            <LoadMoreSentinel
              active={hasNextPage && !isPlaceholderData}
              busy={false}
              rootMargin="480px"
              onReach={() => fetchNextPage()}
            />
          )}
        </div>
      )}
    </div>
  );
}
