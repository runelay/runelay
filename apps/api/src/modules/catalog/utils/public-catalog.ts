import { googleServiceSchema, isPublicHttpsUrl, sourceNameSchema } from "@runelay/shared";
import { z } from "zod";
import { FALLBACK_CATALOG } from "@/modules/catalog/constants/fallback-catalog.constants";
import {
  PUBLIC_CATALOG_VERSION,
  SIMPLE_ICONS_HOST,
  SUPPORTED_REQUIREMENTS,
} from "@/modules/catalog/constants/public-catalog.constants";
import type { CatalogItem, CatalogSection, CatalogTarget, HiddenEntry } from "@/modules/catalog/types/catalog.types";
import { placeholdersOf } from "@/modules/catalog/utils/catalog-template";
import type { OAuthBroker } from "@/modules/oauth/types/oauth.types";
import { hashUrl } from "@/modules/sources/utils/url-hash";

const MAX_SECTIONS = 50;
const MAX_ENTRIES = 10_000;

const FORBIDDEN_HEADERS = new Set([
  "connection",
  "content-length",
  "content-type",
  "host",
  "proxy-authorization",
  "transfer-encoding",
  "upgrade",
]);

const text = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^\P{Cc}+$/u);

const localized = (max: number) => z.object({ "pt-BR": text(max), en: text(max) });

const publicUrl = z.string().max(500).refine(isPublicHttpsUrl);

const fieldName = z.string().regex(/^[A-Za-z0-9_]{1,64}$/);

const headerName = z
  .string()
  .regex(/^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,100}$/)
  .refine((name) => !FORBIDDEN_HEADERS.has(name.toLowerCase()));

const templateValue = z
  .string()
  .max(500)
  .regex(/^[\x20-\x7e]*$/);

const isSmallMap = (map: Record<string, string>) => Object.keys(map).length <= 20;

const headersSchema = z.record(headerName, templateValue).refine(isSmallMap).default({});

const querySchema = z.record(text(100), templateValue).refine(isSmallMap).default({});

const keySchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("header"), name: headerName, prefix: templateValue, field: fieldName }),
  z.object({ type: z.literal("query"), name: text(100), field: fieldName }),
  z.object({ type: z.literal("basic"), usernameField: fieldName.nullable(), passwordField: fieldName.nullable() }),
]);

const connectionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("mcp"), key: keySchema.optional() }),
  z.object({
    kind: z.literal("openapi"),
    baseUrl: z
      .string()
      .max(500)
      .regex(/^https:\/\/[^\s@\\?#]+$/)
      .optional(),
    key: keySchema.optional(),
    headers: headersSchema,
    query: querySchema,
    extraSpecs: z.never().optional(),
  }),
  z.object({ kind: z.literal("google"), service: googleServiceSchema }),
]);

const fieldSchema = z.object({
  name: fieldName,
  label: localized(120).optional(),
  secret: z.boolean(),
  file: z.literal(false).optional(),
  choices: z.array(text(200)).min(1).max(100).optional(),
  default: z.string().max(500).optional(),
});

const entrySchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/),
  name: localized(80),
  description: localized(400),
  url: publicUrl,
  icon: z.object({ light: publicUrl, dark: publicUrl, style: z.enum(["tile", "mark", "silhouette"]) }).nullable(),
  auth: z.enum(["oauth", "api_key", "none"]),
  tokenUrl: publicUrl.nullable(),
  category: z.string().regex(/^[a-z0-9_-]{1,40}$/),
  featured: z.boolean(),
  origin: z.enum(["official", "community"]),
  homepage: publicUrl.nullable(),
  connection: connectionSchema,
  fields: z.array(fieldSchema).max(10).default([]),
  setup: localized(1000).optional(),
});

const requirementsSchema = z.object({
  id: z.string().max(64),
  url: z.string().max(500),
  requires: z.array(z.string().max(64)).max(20),
  oauth: z
    .object({
      provider: z.string().max(64),
      tokenAlternative: z.object({ requires: z.array(z.string().max(64)).max(20) }),
    })
    .optional(),
});

const sectionSchema = z.object({
  id: z.string().regex(/^[a-z0-9_-]{1,40}$/),
  title: localized(80),
  items: z.array(z.unknown()),
});

const catalogSchema = z.object({
  version: z.literal(PUBLIC_CATALOG_VERSION),
  sections: z.array(z.unknown()).max(MAX_SECTIONS),
});

type PublicEntry = z.output<typeof entrySchema>;
type Read = { item: CatalogItem } | { reason: string };

const LOCAL_BROKERS = FALLBACK_CATALOG.flatMap(({ items }) => items).flatMap(({ url, broker }) =>
  broker ? [{ urlHash: hashUrl(url), broker }] : [],
);

const localBroker = (provider: string, url: string) => {
  const urlHash = hashUrl(url);
  return LOCAL_BROKERS.find((known) => known.broker.provider === provider && known.urlHash === urlHash)?.broker;
};

const usedFields = ({ connection }: PublicEntry) => {
  if (connection.kind === "google") return [];
  const { key } = connection;
  const keyed = !key ? [] : key.type === "basic" ? [key.usernameField, key.passwordField] : [key.field];
  const templates =
    connection.kind === "openapi"
      ? [connection.baseUrl ?? "", ...Object.values(connection.headers), ...Object.values(connection.query)]
      : [];
  return [...keyed.filter((name) => name !== null), ...templates.flatMap(placeholdersOf)];
};

const problemOf = (entry: PublicEntry) => {
  const { auth, connection, fields } = entry;
  const names = new Set(fields.map(({ name }) => name));
  if (names.size !== fields.length || usedFields(entry).some((name) => !names.has(name))) return "invalid";
  if (!sourceNameSchema.safeParse(entry.id).success) return "invalid";
  if (connection.kind === "google" && (auth !== "oauth" || fields.length > 0)) return "invalid";
  if (connection.kind === "mcp" && connection.key?.type === "query") return "mcp_query_key";
  if (auth === "api_key" && fields.length === 0) return "invalid";
  if (connection.kind === "openapi" && connection.baseUrl && placeholdersOf(connection.baseUrl).length === 0)
    return isPublicHttpsUrl(connection.baseUrl) ? null : "invalid";
  return null;
};

const targetOf = (connection: PublicEntry["connection"]): CatalogTarget => {
  if (connection.kind === "google") return connection;
  if (connection.kind === "mcp") return { kind: "mcp", key: connection.key ?? null };
  const { kind, baseUrl = null, key = null, headers, query } = connection;
  return { kind, baseUrl, key, headers, query };
};

const legacyIcon = (icon: PublicEntry["icon"]) => {
  if (!icon) return null;
  const { hostname, pathname } = new URL(icon.light);
  return hostname === SIMPLE_ICONS_HOST ? (pathname.split("/")[1] ?? null) : icon.light;
};

const toItem = (entry: PublicEntry, broker: OAuthBroker | undefined): CatalogItem => {
  const { connection, icon, fields, setup, auth, ...rest } = entry;
  return {
    ...rest,
    icon: legacyIcon(icon),
    artwork: icon,
    auth: fields.length > 0 && !broker ? "api_key" : auth,
    setup: setup ?? null,
    fields: fields.map(({ name, label, secret, choices, default: initial }) => ({
      name,
      label: label ?? null,
      secret,
      choices: choices ?? [],
      default: initial ?? null,
    })),
    target: targetOf(connection),
    ...(broker ? { broker } : {}),
  };
};

const readEntry = (raw: unknown): Read => {
  const needs = requirementsSchema.safeParse(raw);
  if (!needs.success) return { reason: "invalid" };
  const { requires, oauth, url } = needs.data;
  const brokered = requires.includes("oauth_broker");
  if (brokered && !oauth) return { reason: "invalid" };
  const broker = brokered && oauth ? localBroker(oauth.provider, url) : undefined;
  const pending = brokered && !broker ? (oauth?.tokenAlternative.requires ?? []) : requires;
  const missing = pending.find((need) => !SUPPORTED_REQUIREMENTS.has(need) && !(broker && need === "oauth_broker"));
  if (missing) return { reason: missing };
  const parsed = entrySchema.safeParse(raw);
  if (!parsed.success) return { reason: "invalid" };
  const entry = parsed.data;
  const problem = problemOf(entry);
  if (problem) return { reason: problem };
  if (brokered && !broker && entry.fields.length === 0) return { reason: "oauth_broker" };
  if (entry.auth === "oauth" && entry.connection.kind === "openapi" && entry.fields.length === 0)
    return { reason: "openapi_oauth" };
  return { item: toItem(entry, broker) };
};

const idOf = (raw: unknown) => requirementsSchema.pick({ id: true }).safeParse(raw).data?.id ?? null;

export const readPublicCatalog = (data: unknown): { sections: CatalogSection[]; hidden: HiddenEntry[] } | null => {
  const catalog = catalogSchema.safeParse(data);
  if (!catalog.success) return null;
  const hidden: HiddenEntry[] = [];
  const seen = new Set<string>();
  const sections: CatalogSection[] = [];
  let total = 0;
  for (const raw of catalog.data.sections) {
    const section = sectionSchema.safeParse(raw);
    if (!section.success) continue;
    const { id, title, items: entries } = section.data;
    total += entries.length;
    if (total > MAX_ENTRIES) return null;
    const items: CatalogItem[] = [];
    for (const entry of entries) {
      const read = readEntry(entry);
      if ("reason" in read) hidden.push({ id: idOf(entry), reason: read.reason });
      else if (seen.has(read.item.id)) hidden.push({ id: read.item.id, reason: "duplicate" });
      else {
        seen.add(read.item.id);
        items.push(read.item);
      }
    }
    if (items.length > 0) sections.push({ id, title, items });
  }
  return sections.length > 0 ? { sections, hidden } : null;
};
