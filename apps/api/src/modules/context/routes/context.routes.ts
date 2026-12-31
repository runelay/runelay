import { assistSchema, contextBriefSchema, contextSearchSchema } from "@runelay/shared";
import { Hono } from "hono";
import { requireOrganization } from "@/modules/auth/middlewares/authenticate";
import { commandsSchema, matches, matchesSchema } from "@/modules/context/repositories/matches.repository";
import { assist } from "@/modules/context/services/assist.service";
import { buildBrief, searchCommands, searchContext } from "@/modules/context/services/context.service";
import { respond } from "@/shared/http";
import type { AppEnv } from "@/shared/types/app.types";
import { validate } from "@/shared/validator";

export const contextRoutes = new Hono<AppEnv>()
  .use(requireOrganization)
  .post("/assist", validate("json", assistSchema), (c) => respond(c, assist(c.var, c.req.valid("json"))))
  .get("/matches", validate("query", matchesSchema), (c) =>
    respond(c, matches(c.var.organizationId, c.req.valid("query"), c.var.viewerId)),
  )
  .get("/search", validate("query", contextSearchSchema), (c) =>
    respond(c, searchContext(c.var.organizationId, c.req.valid("query"), c.var.viewerId)),
  )
  .get("/commands", validate("query", commandsSchema), async (c) =>
    respond(c, await searchCommands(c.var.organizationId, c.req.valid("query"), c.var.viewerId)),
  )
  .get("/brief", validate("query", contextBriefSchema), (c) =>
    respond(c, buildBrief(c.var.organizationId, c.req.valid("query"), c.var.viewerId)),
  );
