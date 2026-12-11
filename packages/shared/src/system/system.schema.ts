import { z } from "zod";

export const updateTelemetrySchema = z.object({
  enabled: z.boolean(),
});
