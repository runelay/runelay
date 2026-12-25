import type { SourceView } from "@runelay/shared";
import { googleSourceUrl, MULTI_SERVICE_GOOGLE } from "@/modules/catalog/constants/fallback-catalog.constants";
import type { CatalogItem, CatalogSection } from "@/modules/catalog/types/catalog.types";
import { FALLBACK_SECTIONS } from "@/modules/catalog/utils/fallback-catalog";
import { hashUrl } from "@/modules/sources/utils/url-hash";
import { foldText } from "@/shared/utils/fold-text";

export type CatalogMeta = Pick<SourceView, "icon" | "artwork" | "auth" | "tokenUrl">;

export interface IndexedItem {
  section: CatalogSection;
  item: CatalogItem;
  urlHash: string;
  haystack: string;
}

const UNKNOWN: CatalogMeta = { icon: null, artwork: null, auth: null, tokenUrl: null };

const indexItems = (sections: CatalogSection[]): IndexedItem[] =>
  sections.flatMap((section) =>
    section.items.map((item) => ({
      section,
      item,
      urlHash: hashUrl(item.target.kind === "google" ? googleSourceUrl([item.target.service]) : item.url),
      haystack: foldText(
        [item.id, ...new Set([...Object.values(item.name), ...Object.values(item.description)])].join(" "),
      ),
    })),
  );

const metaOf = (items: IndexedItem[]) =>
  items.map(({ urlHash, item: { icon, artwork, auth, tokenUrl } }): [string, CatalogMeta] => [
    urlHash,
    { icon, artwork, auth, tokenUrl },
  ]);

const FALLBACK_ITEMS = indexItems(FALLBACK_SECTIONS);

const KNOWN_META: [string, CatalogMeta][] = [
  [hashUrl(MULTI_SERVICE_GOOGLE.url), { ...UNKNOWN, icon: MULTI_SERVICE_GOOGLE.icon, auth: MULTI_SERVICE_GOOGLE.auth }],
  ...metaOf(FALLBACK_ITEMS),
];

const indexOf = (items: IndexedItem[]) => ({
  items,
  byId: new Map(items.toReversed().map((indexed) => [indexed.item.id, indexed.item])),
  meta: new Map([...KNOWN_META, ...metaOf(items)]),
});

const FALLBACK_INDEX = indexOf(FALLBACK_ITEMS);

let current = FALLBACK_INDEX;

export const catalogItems = () => current.items;

export const catalogItem = (id: string) => current.byId.get(id);

export const catalogMeta = (urlHash: string | null) => (urlHash && current.meta.get(urlHash)) || UNKNOWN;

export const usesFallbackCatalog = () => current === FALLBACK_INDEX;

export const applyCatalog = (sections: CatalogSection[] | null) => {
  current = sections ? indexOf(indexItems(sections)) : FALLBACK_INDEX;
};
