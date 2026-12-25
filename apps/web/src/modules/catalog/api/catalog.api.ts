import type { CatalogInstallView, CatalogPageView, SourceView } from "@runelay/shared";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { Locale } from "@/lib/i18n/locale";
import { nextSectionStart } from "@/modules/catalog/utils/catalog-pages";

export const CATALOG_KEY = ["catalog"];

const PAGE_SIZE = 40;
const PREVIEW_SIZE = 6;
const FIRST_PREVIEW_SIZE = 10;

export interface CatalogFilter {
  query?: string;
  category?: string;
  section?: string;
}

const isPreview = ({ query, category, section }: CatalogFilter) => !query && !category && !section;

export const catalogQuery = (filter: CatalogFilter, locale: Locale) => {
  const { query, category, section } = filter;
  const preview = isPreview(filter);
  return infiniteQueryOptions({
    queryKey: [...CATALOG_KEY, { query, category, section }, locale],
    queryFn: ({ pageParam }) => {
      const size = preview ? (pageParam === 0 ? FIRST_PREVIEW_SIZE : PREVIEW_SIZE) : PAGE_SIZE;
      const params = new URLSearchParams({ locale, cursor: String(pageParam), limit: String(size) });
      if (query) params.set("query", query);
      if (category) params.set("category", category);
      if (section) params.set("section", section);
      return api.get<CatalogPageView>(`/catalog?${params}`);
    },
    initialPageParam: 0,
    getNextPageParam: (page, _pages, start) => (preview ? nextSectionStart(page, start) : page.nextCursor),
  });
};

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
