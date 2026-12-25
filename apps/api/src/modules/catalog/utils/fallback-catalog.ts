import { FALLBACK_CATALOG } from "@/modules/catalog/constants/fallback-catalog.constants";
import type { CatalogField, CatalogItem, CatalogSection, FallbackEntry } from "@/modules/catalog/types/catalog.types";
import { communitySections } from "@/modules/catalog/utils/community-catalog";
import { embedCommunityCatalog } from "@/modules/catalog/utils/community-embed" with { type: "macro" };

const EMBEDDED_ENTRIES: unknown[] = embedCommunityCatalog();

const TOKEN_FIELD: CatalogField = { name: "token", label: null, secret: true, choices: [], default: null };

const bothLocales = (value: string) => ({ "pt-BR": value, en: value });

const toItem = (entry: FallbackEntry, community: boolean): CatalogItem => ({
  id: entry.id,
  name: bothLocales(entry.name),
  description: bothLocales(entry.description),
  url: entry.url,
  icon: entry.icon,
  artwork: null,
  auth: entry.auth,
  tokenUrl: entry.tokenUrl ?? null,
  category: null,
  featured: entry.featured ?? false,
  origin: community ? "community" : "official",
  homepage: null,
  setup: null,
  fields: entry.auth === "api_key" || entry.broker ? [TOKEN_FIELD] : [],
  target: entry.googleService
    ? { kind: "google", service: entry.googleService }
    : { kind: "mcp", key: { type: "header", name: "Authorization", prefix: "Bearer ", field: "token" } },
  ...(entry.broker ? { broker: entry.broker } : {}),
});

export const FALLBACK_SECTIONS: CatalogSection[] = [
  ...FALLBACK_CATALOG,
  ...communitySections(EMBEDDED_ENTRIES, FALLBACK_CATALOG),
].map(({ id, title, items }) => ({
  id,
  title: bothLocales(title),
  items: items.map((item) => toItem(item, id === "community")),
}));
