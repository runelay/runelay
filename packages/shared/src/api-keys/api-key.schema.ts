import { z } from "zod";
import { activityCallsSchema } from "../activity/activity.schema";

export const createApiKeySchema = z.object({
  name: z.string().trim().min(1).max(64),
});

export const checkAgentKeySchema = createApiKeySchema.extend({
  key: z.string().min(1).max(512),
});

export const KEY_ACTIVITY_KINDS = ["tool", "http"] as const;

export const keyActivitySchema = activityCallsSchema
  .pick({ cursor: true, limit: true, status: true, query: true })
  .extend({ kind: z.enum(KEY_ACTIVITY_KINDS).optional() });

export const listApiKeysSchema = z.object({
  owner: z.literal("me").optional(),
  query: z.string().trim().max(64).optional(),
});
