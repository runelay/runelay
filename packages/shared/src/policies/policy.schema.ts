import { z } from "zod";
import { paginationSchema } from "../pagination/pagination.schema";

export const POLICY_ACTIONS = ["allow", "deny", "approve"] as const;

export const POLICY_CONDITION_OPS = ["eq", "neq", "gt", "gte", "lt", "lte", "contains", "exists"] as const;

export const APPROVAL_STATUSES = ["pending", "approved", "denied", "used", "expired"] as const;

export const APPROVAL_FILTERS = [...APPROVAL_STATUSES, "history"] as const;

export const POLICY_WILDCARD = "*";

export const POLICY_NAME_MAX = 80;

export const POLICY_TARGET_MAX = 200;

export const POLICY_CONDITIONS_MAX = 10;

export const POLICY_PATH_MAX = 200;

export const POLICY_PATH_PATTERN = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/;

export const APPROVAL_REASON_MAX = 500;

export const jsonScalarSchema = z.union([z.string().max(1000), z.number(), z.boolean(), z.null()]);

export const policyConditionSchema = z.object({
  path: z
    .string()
    .trim()
    .min(1)
    .max(POLICY_PATH_MAX)
    .regex(POLICY_PATH_PATTERN, "Use um caminho com pontos, como amount ou customer.id"),
  op: z.enum(POLICY_CONDITION_OPS),
  value: jsonScalarSchema.optional(),
});

const policyNameSchema = z.string().trim().min(1).max(POLICY_NAME_MAX);

const policyTargetSchema = z.string().trim().min(1).max(POLICY_TARGET_MAX);

const policyConditionsSchema = z.array(policyConditionSchema).max(POLICY_CONDITIONS_MAX);

const policyMembersSchema = z
  .array(z.string().trim().min(1).max(POLICY_TARGET_MAX))
  .refine((ids) => new Set(ids).size === ids.length);

const policyPositionSchema = z.number().int().min(0).max(100_000);

export const createPolicySchema = z.object({
  name: policyNameSchema,
  source: policyTargetSchema,
  tool: policyTargetSchema,
  action: z.enum(POLICY_ACTIONS),
  conditions: policyConditionsSchema.default([]),
  memberIds: policyMembersSchema.optional(),
  position: policyPositionSchema.optional(),
  enabled: z.boolean().default(true),
});

const policyFieldsSchema = z
  .object({
    name: policyNameSchema,
    source: policyTargetSchema,
    tool: policyTargetSchema,
    action: z.enum(POLICY_ACTIONS),
    conditions: policyConditionsSchema,
    memberIds: policyMembersSchema,
    position: policyPositionSchema,
    enabled: z.boolean(),
  })
  .partial();

const NO_FIELDS_MESSAGE = "Envie ao menos um campo";

export const updatePolicySchema = policyFieldsSchema.refine((body) => Object.keys(body).length > 0, NO_FIELDS_MESSAGE);

export const listApprovalsSchema = paginationSchema.extend({
  status: z.enum(APPROVAL_FILTERS).optional(),
});

export const consentSchema = z.strictObject({ allow: z.boolean() });

export const denyApprovalSchema = z.object({
  reason: z
    .string()
    .trim()
    .transform((value) => value.slice(0, APPROVAL_REASON_MAX))
    .optional(),
});

export const recordIdSchema = z.object({ id: z.string().trim().min(1) });

export const updatePolicyToolSchema = policyFieldsSchema
  .extend(recordIdSchema.shape)
  .refine((body) => Object.keys(body).length > 1, NO_FIELDS_MESSAGE);
