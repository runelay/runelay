import type { CatalogConnectorView, CatalogPageView } from "@runelay/shared";
import type { InfiniteData } from "@tanstack/react-query";

export type CachedCatalog = CatalogPageView | InfiniteData<CatalogPageView>;

const updatePage = (page: CatalogPageView, id: string, change: Partial<CatalogConnectorView>) => ({
  ...page,
  sections: page.sections.map((section) => ({
    ...section,
    items: section.items.map((item) => (item.id === id ? { ...item, ...change } : item)),
  })),
});

export const updateConnector = (
  catalog: CachedCatalog,
  id: string,
  change: Partial<CatalogConnectorView>,
): CachedCatalog =>
  "pages" in catalog
    ? { ...catalog, pages: catalog.pages.map((page) => updatePage(page, id, change)) }
    : updatePage(catalog, id, change);
