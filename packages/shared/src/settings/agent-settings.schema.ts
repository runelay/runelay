import { z } from "zod";
import { visibilitySchema } from "../visibility/visibility.schema";

export const updateAgentSettingsSchema = z
  .strictObject({ agentItemsVisibility: visibilitySchema, agentGovernance: z.boolean() })
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Envie ao menos um campo");
