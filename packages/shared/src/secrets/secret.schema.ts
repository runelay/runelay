import { z } from "zod";
import { memoryFolderColorSchema } from "../memories/memory-folder.schema";
import { receivedFromSchema } from "../origin/received-from.schema";
import { paginationSchema } from "../pagination/pagination.schema";

export const SECRET_VALUE_MAX = 10_000;

export const SECRET_GRANTS_MAX = 100;

export const SECRET_FIELDS_MAX = 100;

export const SECRET_FIELDS_TOTAL_MAX = 50_000;

export const SECRET_VAULT_NAME_MAX = 60;

export const SECRET_VAULT_ACCESS_MAX = 200;

export const PERSONAL_VAULT = "personal";

export const SECRET_TYPES = ["key", "env", "login", "database", "ssh", "note", "card"] as const;

export const SECRET_FIELD_TYPES = [
  "env",
  "login",
  "database",
  "card",
] as const satisfies (typeof SECRET_TYPES)[number][];

export const DEFAULT_SECRET_TYPE = "key" satisfies (typeof SECRET_TYPES)[number];

export const SECRET_VAULT_LEVELS = ["use", "edit"] as const;

export const SECRET_APPROVALS = ["hour", "always", "never"] as const;

export const SECRET_REQUEST_STATUSES = ["pending", "approved", "denied", "used", "expired"] as const;

export const SECRET_REQUEST_PURPOSES = ["read", "share"] as const;

export const DEFAULT_SECRET_APPROVAL = "hour" satisfies (typeof SECRET_APPROVALS)[number];

export const secretNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/, "Use letras minúsculas, números, hífen e sublinhado");

const secretValueSchema = z.string().min(1).max(SECRET_VALUE_MAX);

const secretGrantsSchema = z.array(z.string().trim().min(1).max(128)).max(SECRET_GRANTS_MAX);

const secretApprovalSchema = z.enum(SECRET_APPROVALS);

const secretVaultIdSchema = z.string().trim().min(1).max(64);

const secretSearchSchema = z.string().trim().max(200);

const secretFieldNameSchema = z
  .string()
  .regex(/^[A-Za-z_][A-Za-z0-9_.-]{0,63}$/, "Use letras, números, ponto, hífen e sublinhado, sem começar por número");

const hasUniqueNames = (fields: { name: string }[]) => new Set(fields.map(({ name }) => name)).size === fields.length;

const isWithinTotal = (fields: { value?: string }[]) =>
  fields.reduce((total, { value }) => total + (value?.length ?? 0), 0) <= SECRET_FIELDS_TOTAL_MAX;

const secretFieldsSchema = z
  .array(z.object({ name: secretFieldNameSchema, value: secretValueSchema }))
  .min(1)
  .max(SECRET_FIELDS_MAX)
  .refine(hasUniqueNames, "Cada campo precisa de um nome diferente")
  .refine(isWithinTotal, "Os valores passam do tamanho máximo do item");

const secretFieldPatchesSchema = z
  .array(z.object({ name: secretFieldNameSchema, value: secretValueSchema.optional() }))
  .min(1)
  .max(SECRET_FIELDS_MAX)
  .refine(hasUniqueNames, "Cada campo precisa de um nome diferente")
  .refine(isWithinTotal, "Os valores passam do tamanho máximo do item");

export const isMultiFieldSecretType = (type: (typeof SECRET_TYPES)[number]) =>
  (SECRET_FIELD_TYPES as readonly string[]).includes(type);

const hasContentForType = ({
  type,
  value,
  fields,
}: {
  type: (typeof SECRET_TYPES)[number];
  value?: unknown;
  fields?: unknown;
}) =>
  isMultiFieldSecretType(type)
    ? fields !== undefined && value === undefined
    : value !== undefined && fields === undefined;

export const createSecretSchema = z
  .object({
    name: secretNameSchema,
    type: z.enum(SECRET_TYPES).default(DEFAULT_SECRET_TYPE),
    value: secretValueSchema.optional(),
    fields: secretFieldsSchema.optional(),
    vaultId: secretVaultIdSchema.nullable().default(null),
    apiKeyIds: secretGrantsSchema,
    approval: secretApprovalSchema.default(DEFAULT_SECRET_APPROVAL),
    receivedFrom: receivedFromSchema.optional(),
  })
  .refine(hasContentForType, "Envie value ou fields, de acordo com o tipo do item");

export const createAgentSecretSchema = z
  .strictObject(
    {
      name: secretNameSchema,
      type: z.enum(SECRET_TYPES).default(DEFAULT_SECRET_TYPE),
      value: secretValueSchema.optional(),
      fields: secretFieldsSchema.optional(),
      vault: z.string().trim().min(1).max(SECRET_VAULT_NAME_MAX).default(PERSONAL_VAULT),
    },
    { error: ({ code }) => (code === "unrecognized_keys" ? "Unknown argument" : undefined) },
  )
  .refine(hasContentForType, "Pass value or fields, according to the type");

export const updateSecretSchema = z
  .object({
    name: secretNameSchema,
    type: z.never(),
    value: secretValueSchema,
    fields: secretFieldPatchesSchema,
    vaultId: secretVaultIdSchema.nullable(),
    apiKeyIds: secretGrantsSchema,
    approval: secretApprovalSchema,
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Envie ao menos um campo")
  .refine(({ value, fields }) => value === undefined || fields === undefined, "Envie value ou fields, não os dois");

export const listSecretsSchema = paginationSchema.extend({
  vault: secretVaultIdSchema.optional(),
  type: z.enum(SECRET_TYPES).optional(),
  q: secretSearchSchema.optional(),
});

export const readSecretSchema = z.object({
  name: secretNameSchema,
  vault: z.string().trim().min(1).max(SECRET_VAULT_NAME_MAX).optional(),
  field: secretFieldNameSchema.optional(),
});

const secretVaultNameSchema = z
  .string()
  .normalize("NFC")
  .trim()
  .min(1)
  .max(SECRET_VAULT_NAME_MAX)
  .refine((name) => name.toLowerCase() !== PERSONAL_VAULT, "Este nome é reservado para o cofre pessoal");

const secretVaultAccessSchema = z
  .array(z.object({ roleId: z.string().trim().min(1).max(64), level: z.enum(SECRET_VAULT_LEVELS) }))
  .max(SECRET_VAULT_ACCESS_MAX)
  .refine(
    (access) => new Set(access.map(({ roleId }) => roleId)).size === access.length,
    "Cada cargo só pode aparecer uma vez",
  );

export const createSecretVaultSchema = z.object({
  name: secretVaultNameSchema,
  color: memoryFolderColorSchema,
  access: secretVaultAccessSchema,
});

export const updateSecretVaultSchema = createSecretVaultSchema
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Envie ao menos um campo");
