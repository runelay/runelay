import { updateAgentSettingsSchema } from "@runelay/shared";
import { Hono } from "hono";
import { AGENT_SETTINGS_SESSION_ONLY_MESSAGE } from "@/modules/agent-settings/constants/agent-settings.constants";
import { describeAgentSettings, updateAgentSettings } from "@/modules/agent-settings/services/agent-settings.service";
import { refuseBearer, requireSession } from "@/modules/auth/middlewares/authenticate";
import { auditSessionWrite } from "@/modules/policies/middlewares/audit-session-write";
import { respond } from "@/shared/http";
import type { SessionEnv } from "@/shared/types/app.types";
import { validate } from "@/shared/validator";

export const agentSettingsRoutes = new Hono<SessionEnv>()
  .use(refuseBearer(AGENT_SETTINGS_SESSION_ONLY_MESSAGE))
  .use(requireSession)
  .get("/", (c) => respond(c, describeAgentSettings(c.var.organizationId, c.var.userId)))
  .patch("/", auditSessionWrite, validate("json", updateAgentSettingsSchema), (c) =>
    respond(c, updateAgentSettings(c.var.organizationId, c.var, c.req.valid("json"))),
  );
