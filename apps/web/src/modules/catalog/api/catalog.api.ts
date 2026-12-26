import type { CatalogInstallView, CatalogPageView, SourceView } from "@runelay/shared";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { Locale } from "@/lib/i18n/locale";

export const CATALOG_KEY = ["catalog"];

const PREVIEW_SIZE = 10;
const PAGE_SIZE = 24;

const loadCatalog = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value !== undefined && value !== "") search.set(key, String(value));
  return api.get<CatalogPageView>(`/catalog?${search}`);
};

export const catalogQuery = (locale: Locale, query = "", section?: string) =>
  queryOptions({
    queryKey: [...CATALOG_KEY, "overview", query, section ?? null, locale],
    queryFn: () => loadCatalog({ locale, query, section, sectionLimit: PREVIEW_SIZE }),
  });

export const catalogSectionQuery = (locale: Locale, section: string, query = "") =>
  infiniteQueryOptions({
    queryKey: [...CATALOG_KEY, "section", section, query, locale],
    queryFn: ({ pageParam }) => loadCatalog({ locale, query, section, cursor: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextCursor,
  });

export const catalogInstallQuery = (id: string, locale: Locale) =>
  queryOptions({
    queryKey: ["catalog-connector", id, locale],
    queryFn: () => api.get<CatalogInstallView>(`/catalog/${encodeURIComponent(id)}?${new URLSearchParams({ locale })}`),
    retry: false,
  });

export interface InstallOptions {
  name?: string;
  fields?: Record<string, string>;
  address?: string;
}

export const installConnector = (id: string, options: InstallOptions = {}) =>
  api.post<SourceView>("/catalog/install", { id, ...options });
