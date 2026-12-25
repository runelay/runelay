import { z } from "zod";
import { SECRET_FIELDS_MAX, SECRET_TYPES } from "./secret.schema";

export const SHARE_VALIDITIES = ["1h", "1d", "7d", "30d"] as const;

export const DEFAULT_SHARE_VALIDITY = "7d" satisfies (typeof SHARE_VALIDITIES)[number];

export const SHARE_CIPHERTEXT_MAX = 420_000;

export const SHARE_ACTIVE_MAX = 20;

const base64urlOf = (length: number) => z.string().regex(new RegExp(`^[A-Za-z0-9_-]{${length}}$`), "Formato inválido");

export const shareIdSchema = base64urlOf(22);

export const shareSecretSchema = base64urlOf(43);

export const createSecretShareSchema = z.strictObject({
  id: shareIdSchema,
  ciphertext: z
    .string()
    .min(24)
    .max(SHARE_CIPHERTEXT_MAX)
    .regex(/^[A-Za-z0-9_-]+$/, "Formato inválido"),
  nonce: base64urlOf(16),
  accessHash: shareSecretSchema,
  validity: z.enum(SHARE_VALIDITIES).default(DEFAULT_SHARE_VALIDITY),
  oneTime: z.boolean().default(false),
});

export const openSecretShareSchema = z.strictObject({ access: shareSecretSchema, confirm: z.boolean().default(false) });

export const updateShareSettingsSchema = z.strictObject({ secretLinks: z.boolean() });

const sharedText = z.string().min(1);

const sharePayloadBase = z.object({ name: sharedText.max(64), type: z.enum(SECRET_TYPES) });

export const sharePayloadSchema = z.union([
  sharePayloadBase.extend({ value: sharedText }),
  sharePayloadBase.extend({
    fields: z
      .array(z.object({ name: sharedText.max(64), value: sharedText }))
      .min(1)
      .max(SECRET_FIELDS_MAX),
  }),
]);
