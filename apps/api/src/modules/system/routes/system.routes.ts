import { updateTelemetrySchema } from "@runelay/shared";
import { Hono } from "hono";
import { requireSession } from "@/modules/auth/middlewares/authenticate";
import { describeTelemetry, updateTelemetry } from "@/modules/system/services/telemetry.service";
import { describeVersion, startUpdate } from "@/modules/system/services/version.service";
import { respond } from "@/shared/http";
import type { SessionEnv } from "@/shared/types/app.types";
import { validate } from "@/shared/validator";

export const systemRoutes = new Hono<SessionEnv>()
  .use(requireSession)
  .get("/version", async (c) => respond(c, await describeVersion(c.var.userId)))
  .post("/update", (c) => respond(c, startUpdate(c.var.userId), 202))
  .get("/telemetry", (c) => respond(c, describeTelemetry(c.var.userId)))
  .patch("/telemetry", validate("json", updateTelemetrySchema), (c) =>
    respond(c, updateTelemetry(c.var.userId, c.req.valid("json").enabled)),
  );
