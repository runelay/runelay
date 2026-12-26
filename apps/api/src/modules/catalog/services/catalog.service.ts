import {
  type CatalogConnectorView,
  type CatalogInstallView,
  type CatalogLocale,
  type CatalogPageView,
  type CatalogQueryInput,
  fail,
  isPublicHttpsUrl,
  ok,
  type Result,
  type SourceConfig,
  type SourceView,
  sourceNameSchema,
} from "@runelay/shared";
import { refreshPublicCatalog } from "@/modules/catalog/services/public-catalog.service";
import type { CatalogInstallOptions, CatalogItem } from "@/modules/catalog/types/catalog.types";
import { buildConfig, readFields } from "@/modules/catalog/utils/catalog-config";
import { catalogItem, catalogItems, type IndexedItem } from "@/modules/catalog/utils/catalog-index";
import { isPlaceholderAddress } from "@/modules/catalog/utils/placeholder-address";
import { findSpecBaseUrl } from "@/modules/connectors/clients/openapi.client";
import { brokerEnabled } from "@/modules/oauth/utils/oauth-broker";
import {
  findSource,
  isSourceHidden,
  listInstalledByUrlHash,
  urlHashOf,
} from "@/modules/sources/repositories/source.repository";
import { createSource, ensureCredentialsEditable } from "@/modules/sources/services/source.service";
import type { InstalledSourceRow, SourceKey } from "@/modules/sources/types/source.types";
import type { SourceActor } from "@/modules/sources/types/source-policy.types";
import { foldText } from "@/shared/utils/fold-text";

const MAX_NAME_SUFFIX = 50;

const hasTokenAlternative = ({ auth, fields }: CatalogItem) => auth === "oauth" && fields.length > 0;

const toView = (item: CatalogItem, locale: CatalogLocale, source?: InstalledSourceRow): CatalogConnectorView => ({
  id: item.id,
  name: item.name[locale],
  description: item.description[locale],
  url: item.url,
  icon: item.icon,
  artwork: item.artwork,
  auth: item.auth,
  tokenUrl: item.tokenUrl,
  category: item.category,
  origin: item.origin,
  homepage: item.homepage,
  featured: item.featured,
  tokenAlternative: hasTokenAlternative(item),
  installed: Boolean(source),
  sourceName: source?.name ?? null,
  status: source?.status ?? null,
});

const countCategories = (matches: IndexedItem[]) => {
  const totals = new Map<string, number>();
  for (const { item } of matches) if (item.category) totals.set(item.category, (totals.get(item.category) ?? 0) + 1);
  return [...totals].map(([id, total]) => ({ id, total }));
};

const firstOfEachSection = (matches: IndexedItem[], size: number) => {
  const seen = new Map<IndexedItem["section"], number>();
  return matches.filter(({ section }) => {
    const count = (seen.get(section) ?? 0) + 1;
    seen.set(section, count);
    return count <= size;
  });
};

export const listCatalog = (
  organizationId: string,
  { query, category, section, locale, cursor, limit, sectionLimit }: CatalogQueryInput,
  viewerId: string | null,
): Result<CatalogPageView> => {
  void refreshPublicCatalog();
  const terms = foldText(query ?? "")
    .split(/\s+/)
    .filter(Boolean);
  const found = catalogItems().filter(
    (indexed) => (!section || indexed.section.id === section) && terms.every((term) => indexed.haystack.includes(term)),
  );
  const matches = category ? found.filter(({ item }) => item.category === category) : found;
  const page = sectionLimit ? firstOfEachSection(matches, sectionLimit) : matches.slice(cursor, cursor + limit);
  const installed = listInstalledByUrlHash(
    organizationId,
    page.map(({ urlHash }) => urlHash),
    viewerId,
  );
  if (installed.error) return installed;
  const installedByHash = new Map(installed.data.map((row) => [row.urlHash, row]));
  const sections = [...new Set(page.map((indexed) => indexed.section))].map((group) => ({
    id: group.id,
    title: group.title[locale],
    total: matches.filter((indexed) => indexed.section === group).length,
    items: page
      .filter((indexed) => indexed.section === group)
      .map(({ item, urlHash }) => toView(item, locale, installedByHash.get(urlHash))),
  }));
  return ok({
    sections,
    categories: countCategories(found),
    total: matches.length,
    nextCursor: !sectionLimit && cursor + limit < matches.length ? cursor + limit : null,
  });
};

export const findCatalogItem = async (id: string): Promise<Result<CatalogItem>> => {
  if (!catalogItem(id)) await refreshPublicCatalog();
  const item = catalogItem(id);
  return item ? ok(item) : fail("CATALOG_ITEM_NOT_FOUND");
};

const addressFromSpec = async (item: CatalogItem): Promise<Result<string>> => {
  const declared = await findSpecBaseUrl(item.url);
  if (declared.error) return declared;
  if (!isPublicHttpsUrl(declared.data))
    return fail("CONNECTION_FAILED", "A especificação deste conector não declara um endereço https público.");
  return isPlaceholderAddress(declared.data)
    ? fail(
        "CONNECTION_FAILED",
        `A especificação deste conector declara um endereço de exemplo (${new URL(declared.data).host}). Ele não pode ser instalado pelo catálogo.`,
      )
    : declared;
};

const isAddressFromSpec = ({ target }: CatalogItem) => target.kind === "openapi" && target.baseUrl === null;

export const describeCatalogInstall = async (
  id: string,
  locale: CatalogLocale,
): Promise<Result<CatalogInstallView>> => {
  const found = await findCatalogItem(id);
  if (found.error) return found;
  const item = found.data;
  const { target } = item;
  const confirmAddress = isAddressFromSpec(item) && item.fields.length > 0;
  const fromSpec = confirmAddress ? await addressFromSpec(item) : null;
  if (fromSpec?.error) return fromSpec;
  return ok({
    id: item.id,
    name: item.name[locale],
    auth: item.auth,
    tokenUrl: item.tokenUrl,
    tokenAlternative: hasTokenAlternative(item),
    setup: item.setup?.[locale] ?? null,
    fields: item.fields.map((field) => ({ ...field, label: field.label?.[locale] ?? null })),
    address: fromSpec?.data ?? (target.kind === "mcp" ? item.url : target.kind === "openapi" ? target.baseUrl : null),
    confirmAddress,
  });
};

const sameConnection = (stored: SourceConfig, next: SourceConfig) =>
  urlHashOf(stored) === urlHashOf(next) &&
  (stored.kind !== "openapi" || next.kind !== "openapi" || stored.baseUrl === next.baseUrl);

const canUseName = (
  key: SourceKey,
  viewerId: string | null,
  accepts: (stored: SourceConfig) => boolean,
): Result<boolean> => {
  const stored = findSource(key);
  if (stored.error) return stored.error.code === "SOURCE_NOT_FOUND" ? ok(true) : stored;
  const hidden = isSourceHidden(key, viewerId);
  return hidden.error ? hidden : ok(!hidden.data && accepts(stored.data.config));
};

const pickName = (
  organizationId: string,
  base: string,
  viewerId: string | null,
  accepts: (key: SourceKey, stored: SourceConfig, isBase: boolean) => boolean,
): Result<string> => {
  for (let suffix = 1; suffix <= MAX_NAME_SUFFIX; suffix += 1) {
    const name = suffix === 1 ? base : `${base}_${suffix}`;
    const key = { organizationId, name };
    const usable = canUseName(key, viewerId, (stored) => accepts(key, stored, suffix === 1));
    if (usable.error) return usable;
    if (usable.data) return ok(name);
  }
  return fail("INVALID_INPUT", "Escolha outro nome para esta conexão.");
};

export const installCatalogItem = async (
  organizationId: string,
  id: string,
  actor: SourceActor,
  options: CatalogInstallOptions = {},
): Promise<Result<SourceView>> => {
  const found = await findCatalogItem(id);
  if (found.error) return found;
  const item = found.data;
  const values = readFields(item, options);
  if (values.error) return values;
  const hasValues = Object.keys(values.data).length > 0;
  const address = isAddressFromSpec(item) ? await addressFromSpec(item) : null;
  if (address?.error) return address;
  if (address && hasValues && options.address !== address.data)
    return fail("INVALID_INPUT", `A chave deste conector vai para ${address.data}. Confirme esse endereço em address.`);
  const config = buildConfig(item, values.data, { services: options.services, address: address?.data });
  if (config.error) return config;
  const typed = options.name !== undefined;
  const base = sourceNameSchema.safeParse(options.name ?? item.id);
  if (!base.success) return fail("CATALOG_ITEM_NOT_FOUND");
  const name = pickName(organizationId, base.data, actor.viewerId ?? null, (key, stored, isBase) =>
    typed ? isBase : sameConnection(stored, config.data) && !ensureCredentialsEditable(key, actor).error,
  );
  if (name.error) return name;
  return createSource(organizationId, { name: name.data, config: config.data }, actor, {
    createOnly: typed,
    oauth: item.broker && !hasValues && brokerEnabled() ? { broker: item.broker } : undefined,
  });
};
