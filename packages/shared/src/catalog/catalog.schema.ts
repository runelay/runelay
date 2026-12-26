import { z } from "zod";
import { paginationSchema } from "../pagination/pagination.schema";
import { googleServicesSchema, sourceNameSchema } from "../sources/source.schema";

export const DEFAULT_CATALOG_LOCALE = "pt-BR";

export const catalogLocaleSchema = z.object({
  locale: z
    .string()
    .max(35)
    .default(DEFAULT_CATALOG_LOCALE)
    .transform((locale) => (locale.toLowerCase().startsWith("pt") ? DEFAULT_CATALOG_LOCALE : "en")),
});

export const catalogSearchToolSchema = paginationSchema.extend({
  query: z.string().trim().max(120).optional(),
  category: z.string().trim().max(40).optional(),
  section: z.string().trim().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const catalogQuerySchema = catalogSearchToolSchema.extend({
  ...catalogLocaleSchema.shape,
  sectionLimit: z.coerce.number().int().min(1).max(50).optional(),
});

export const installCatalogSchema = z.object({
  id: z.string().trim().min(1),
  token: z.string().trim().min(1).max(20_000).optional(),
  fields: z
    .record(z.string().max(64), z.string().max(20_000))
    .refine((fields) => Object.keys(fields).length <= 10)
    .optional(),
  address: z.string().max(2000).optional(),
  services: googleServicesSchema.optional(),
  name: sourceNameSchema.optional(),
});

export const installCatalogToolSchema = installCatalogSchema.pick({ id: true, name: true });

export const COMMUNITY_CATEGORIES = [
  "productivity",
  "dev",
  "data",
  "design",
  "marketing",
  "sales",
  "finance",
  "support",
  "ai",
  "other",
] as const;

const PRIVATE_HOST_SUFFIXES = [".localhost", ".local", ".internal", ".lan", ".home.arpa", ".intranet", ".corp"];

export const isPublicHttpsUrl = (value: string) => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  if (host.startsWith("[") || /^\d+(\.\d+){3}$/.test(host) || !host.includes(".")) return false;
  return !PRIVATE_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
};

const URL_IN_TEXT = /[a-z][a-z0-9+.-]*:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|io|dev|app|ai|co|br|so|sh)\b/i;

const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;

const publicHttpsUrlSchema = z
  .string()
  .max(300)
  .regex(/^https:\/\/\S+$/)
  .refine(isPublicHttpsUrl, "Use a public https URL (no IPs, localhost or private hosts)");

const communityDescriptionSchema = z
  .string()
  .min(10)
  .max(90)
  .refine((text) => !URL_IN_TEXT.test(text), "Remove links from the description")
  .refine((text) => !EMOJI.test(text), "Remove emoji from the description");

export const communityEntrySchema = z
  .strictObject({
    $schema: z.string().optional(),
    id: z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}$/),
    name: z.string().min(1).max(40),
    description: z.strictObject({ en: communityDescriptionSchema, "pt-BR": communityDescriptionSchema }),
    url: publicHttpsUrlSchema,
    auth: z.enum(["none", "api_key", "oauth"]),
    tokenUrl: publicHttpsUrlSchema.nullable().optional(),
    icon: publicHttpsUrlSchema
      .regex(/^https:\/\/[^?#\s]+\.(?:svg|png|webp)(?:[?#]\S*)?$/, "Icon must be an .svg, .png or .webp file")
      .nullable()
      .optional(),
    category: z.enum(COMMUNITY_CATEGORIES),
    homepage: publicHttpsUrlSchema.nullable().optional(),
    repository: publicHttpsUrlSchema.nullable().optional(),
    tools: z.array(z.string().min(1).max(128)).max(200),
    submittedBy: z.strictObject({
      name: z
        .string()
        .min(1)
        .max(60)
        .refine((name) => !EMAIL.test(name), "Do not put an e-mail address in the file"),
      github: z
        .string()
        .regex(/^[A-Za-z0-9-]{1,39}$/)
        .nullable()
        .optional(),
    }),
    addedAt: z.iso.date(),
  })
  .refine((entry) => entry.auth === "api_key" || !entry.tokenUrl, {
    path: ["tokenUrl"],
    message: "tokenUrl is only allowed when auth is api_key",
  })
  .meta({
    title: "runelay community catalog entry",
    description: "A remote MCP server listed in the Community section of the runelay catalog.",
  });

export const communityJsonSchema = () => z.toJSONSchema(communityEntrySchema, { target: "draft-2020-12", io: "input" });
