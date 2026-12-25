import { z } from "zod";

export const SECRET_VALUE_MAX = 10_000;

export const SECRET_GRANTS_MAX = 100;

export const SECRET_APPROVALS = ["hour", "always", "never"] as const;

export const SECRET_REQUEST_STATUSES = ["pending", "approved", "denied", "used", "expired"] as const;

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

export const createSecretSchema = z.object({
  name: secretNameSchema,
  value: secretValueSchema,
  apiKeyIds: secretGrantsSchema,
  approval: secretApprovalSchema.default(DEFAULT_SECRET_APPROVAL),
});

export const updateSecretSchema = z
  .object({
    name: secretNameSchema,
    value: secretValueSchema,
    apiKeyIds: secretGrantsSchema,
    approval: secretApprovalSchema,
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Envie ao menos um campo");

export const readSecretSchema = z.object({ name: secretNameSchema });
