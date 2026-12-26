import { Alert02Icon, PlugSocketIcon } from "@hugeicons/core-free-icons";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { StaggerIn } from "@/components/layout/stagger-in";
import { StaggerItem } from "@/components/layout/stagger-item";
import { Button } from "@/components/ui/action/button";
import { EmptyState } from "@/components/ui/display/empty-state";
import { translateError, useT } from "@/lib/i18n";
import { useLocale } from "@/lib/i18n/locale";
import { cn } from "@/lib/utils";
import { catalogQuery } from "@/modules/catalog/api/catalog.api";
import { CatalogSection } from "./catalog-section";
import { CatalogSkeleton } from "./catalog-skeleton";
import { FeaturedConnectorCard } from "./featured-connector-card";

interface CatalogViewProps {
  query?: string;
  section?: string;
}

export function CatalogView({ query, section: only }: CatalogViewProps) {
  const t = useT();
  const { data, error, isPending, isPlaceholderData, isFetching, refetch } = useQuery({
    ...catalogQuery(useLocale(), query, only),
    placeholderData: keepPreviousData,
  });

  if (isPending) return <CatalogSkeleton />;

  if (!data)
    return (
      <EmptyState
        icon={Alert02Icon}
        title={t("catalog.failed")}
        description={translateError(error)}
        action={
          <Button size="sm" variant="glass" loading={isFetching} onClick={() => refetch()}>
            {t("catalog.retry")}
          </Button>
        }
      />
    );

  if (data.total === 0)
    return (
      <EmptyState
        icon={PlugSocketIcon}
        title={query ? t("catalog.emptyQuery", { query }) : t("catalog.emptyCatalog")}
        description={t("catalog.emptyDescription")}
      />
    );

  const featured = data.sections.flatMap(({ items }) => items.filter((item) => item.featured));

  return (
    <StaggerIn
      gap={0.06}
      className={cn(
        "-mx-3 flex flex-col gap-5 transition-opacity duration-200",
        isPlaceholderData && "pointer-events-none opacity-60",
      )}
    >
      {featured.map((connector) => (
        <StaggerItem key={connector.id} className="px-3">
          <FeaturedConnectorCard connector={connector} />
        </StaggerItem>
      ))}
      {data.sections.map((section) => (
        <StaggerItem key={section.id}>
          <CatalogSection section={section} query={query} pinned={Boolean(only)} />
        </StaggerItem>
      ))}
    </StaggerIn>
  );
}
