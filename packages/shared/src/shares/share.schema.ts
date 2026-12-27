import { z } from "zod";
import { memoryPayloadSchema, memorySlugSchema } from "../memories/memory.schema";
import { readSecretSchema, SECRET_FIELDS_MAX, SECRET_TYPES } from "../secrets/secret.schema";
import { skillPayloadSchema, skillSlugSchema } from "../skills/skill.schema";

export const SHARE_KINDS = ["secret", "memory", "skill"] as const;

export const SHARE_VALIDITIES = ["1h", "1d", "7d", "30d", "none"] as const;

export const DEFAULT_SHARE_VALIDITY = "7d" satisfies (typeof SHARE_VALIDITIES)[number];

export const SHARE_CIPHERTEXT_MAX = {
  secret: 420_000,
  memory: 820_000,
  skill: 8_000_000,
} as const satisfies Record<(typeof SHARE_KINDS)[number], number>;

export const SHARE_ACTIVE_MAX = 20;

export const SHARE_PERSON_ACTIVE_MAX = 200;

export const SHARE_PERSON_SIZE_MAX = 50_000_000;

const base64urlOf = (length: number) => z.string().regex(new RegExp(`^[A-Za-z0-9_-]{${length}}$`), "Formato inválido");

const ciphertextSchema = z
  .string()
  .min(24)
  .max(SHARE_CIPHERTEXT_MAX.skill)
  .regex(/^[A-Za-z0-9_-]+$/, "Formato inválido");

const nonceSchema = base64urlOf(16);

export const shareKindSchema = z.enum(SHARE_KINDS);

export const shareIdSchema = base64urlOf(22);

export const shareSecretSchema = base64urlOf(43);

export const createShareSchema = z.strictObject({
  id: shareIdSchema,
  ciphertext: ciphertextSchema,
  nonce: nonceSchema,
  accessHash: shareSecretSchema,
  validity: z.enum(SHARE_VALIDITIES).default(DEFAULT_SHARE_VALIDITY),
  oneTime: z.boolean().default(false),
});

export const createShareSchemaFor = (kind: (typeof SHARE_KINDS)[number]) =>
  createShareSchema
    .refine(({ ciphertext }) => ciphertext.length <= SHARE_CIPHERTEXT_MAX[kind], "O conteúdo passa do tamanho máximo")
    .refine(({ validity }) => kind !== "secret" || validity !== "none", "Link de segredo precisa de validade");

export const openShareSchema = z.strictObject({ access: shareSecretSchema, confirm: z.boolean().default(false) });

export const openedShareSchema = z.object({
  kind: shareKindSchema,
  oneTime: z.boolean(),
  expiresAt: z.iso.datetime({ offset: true }).nullable(),
  sealed: z.object({ ciphertext: ciphertextSchema, nonce: nonceSchema }).nullable(),
});

const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

const isShareOrigin = (origin: string) => {
  if (!URL.canParse(origin)) return false;
  const url = new URL(origin);
  const allowed = url.protocol === "https:" || (url.protocol === "http:" && LOOPBACK_HOSTS.includes(url.hostname));
  return allowed && url.origin === origin && (url.port === "" || Number(url.port) >= 1024);
};

export const importShareSchema = z.strictObject({
  origin: z.string().max(300).refine(isShareOrigin, "Endereço inválido"),
  id: shareIdSchema,
  access: shareSecretSchema,
  kind: shareKindSchema,
  confirm: z.boolean().default(false),
});

export const updateShareSettingsSchema = z.strictObject({ shareLinks: z.boolean() });

const secretText = z.string().min(1);

const secretPayloadBase = z.object({ name: secretText.max(64), type: z.enum(SECRET_TYPES) });

export const secretPayloadSchema = z.union([
  secretPayloadBase.extend({ value: secretText }),
  secretPayloadBase.extend({
    fields: z
      .array(z.object({ name: secretText.max(64), value: secretText }))
      .min(1)
      .max(SECRET_FIELDS_MAX),
  }),
]);

export const SHARE_PAYLOADS = {
  secret: secretPayloadSchema,
  memory: memoryPayloadSchema,
  skill: skillPayloadSchema,
} as const satisfies Record<(typeof SHARE_KINDS)[number], z.ZodType>;

export const AGENT_SECRET_SHARE_VALIDITIES = ["1h", "1d", "7d"] as const;

export const DEFAULT_AGENT_SECRET_SHARE_VALIDITY = "1d" satisfies (typeof AGENT_SECRET_SHARE_VALIDITIES)[number];

export const AGENT_ITEM_SHARE_VALIDITIES = ["1h", "1d", "7d", "30d"] as const;

const agentItemShareFields = {
  validity: z.enum(AGENT_ITEM_SHARE_VALIDITIES).default(DEFAULT_SHARE_VALIDITY),
  oneTime: z.boolean().default(false),
};

export const agentMemoryShareSchema = z.strictObject({ slug: memorySlugSchema, ...agentItemShareFields });

export const agentSkillShareSchema = z.strictObject({ slug: skillSlugSchema, ...agentItemShareFields });

export const agentSecretShareSchema = readSecretSchema
  .pick({ name: true, vault: true })
  .strict()
  .extend({
    validity: z.enum(AGENT_SECRET_SHARE_VALIDITIES).default(DEFAULT_AGENT_SECRET_SHARE_VALIDITY),
  });
