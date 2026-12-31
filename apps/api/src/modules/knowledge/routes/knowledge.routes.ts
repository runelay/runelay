import {
  changeProposalSchema,
  createProposalSchema,
  decisionTargetsSchema,
  dismissConflictSchema,
  knowledgeConflictPairSchema,
  knowledgeConflictsSchema,
  knowledgeDecisionSchema,
  knowledgeInsightsSchema,
  knowledgeKindSchema,
  knowledgeNetworkSchema,
  knowledgeSettingsSchema,
  knowledgeTimelineSchema,
  listProposalsSchema,
  listResponsibilitiesSchema,
  paginationSchema,
  resolveConflictSchema,
  restoreSkillSchema,
  skillResponsibilitySchema,
} from "@runelay/shared";
import { Hono } from "hono";
import { refuseApiKeys, requireOrganization } from "@/modules/auth/middlewares/authenticate";
import { PEOPLE_ONLY_MESSAGE } from "@/modules/knowledge/constants/knowledge.constants";
import {
  dismissConflict,
  listConflicts,
  listNetwork,
  readConflict,
  resolveConflict,
} from "@/modules/knowledge/services/conflict.service";
import { decide, listDecisionTargets } from "@/modules/knowledge/services/decision.service";
import { describeCounts, describeInsights, listTimeline } from "@/modules/knowledge/services/insight.service";
import {
  changeProposal,
  createProposal,
  listProposals,
  readProposal,
} from "@/modules/knowledge/services/proposal.service";
import { changeResponsibility, listSingleOwner } from "@/modules/knowledge/services/responsibility.service";
import { describeCapabilities, updateSettings } from "@/modules/knowledge/services/settings.service";
import {
  describeItem,
  listSkillVersions,
  readSkillVersion,
  restoreSkill,
} from "@/modules/knowledge/services/skill-version.service";
import { missing } from "@/modules/knowledge/utils/result";
import { requirePermission } from "@/modules/organizations/middlewares/require-permission";
import { auditSessionWrite } from "@/modules/policies/middlewares/audit-session-write";
import { respond, respondError } from "@/shared/http";
import type { AppEnv } from "@/shared/types/app.types";
import { validate } from "@/shared/validator";

const peopleOnly = refuseApiKeys(PEOPLE_ONLY_MESSAGE);

export const knowledgeRoutes = new Hono<AppEnv>()
  .use(requireOrganization)
  .get("/capabilities", (c) => respond(c, describeCapabilities(c.var)))
  .patch(
    "/settings",
    peopleOnly,
    requirePermission("organization.settings"),
    auditSessionWrite,
    validate("json", knowledgeSettingsSchema),
    (c) => {
      const { userId } = c.var;
      if (!userId) return respondError(c, "SESSION_REQUIRED");
      return respond(c, updateSettings({ ...c.var, userId }, c.req.valid("json")));
    },
  )
  .get("/counts", peopleOnly, (c) => respond(c, describeCounts(c.var)))
  .get("/items/:kind/:slug", (c) => {
    const kind = knowledgeKindSchema.safeParse(c.req.param("kind"));
    return respond(c, kind.success ? describeItem(c.var, kind.data, c.req.param("slug")) : missing());
  })
  .get("/network", validate("query", knowledgeNetworkSchema), (c) =>
    respond(c, listNetwork(c.var, c.req.valid("query"))),
  )
  .get("/conflicts", validate("query", knowledgeConflictsSchema), (c) =>
    respond(c, listConflicts(c.var, c.req.valid("query"))),
  )
  .get("/conflicts/pair", validate("query", knowledgeConflictPairSchema), (c) =>
    respond(c, readConflict(c.var, c.req.valid("query"))),
  )
  .post(
    "/conflicts/dismiss",
    peopleOnly,
    requirePermission("memories.write"),
    validate("json", dismissConflictSchema),
    (c) => respond(c, dismissConflict(c.var, c.req.valid("json"))),
  )
  .post(
    "/conflicts/resolve",
    peopleOnly,
    requirePermission("memories.write"),
    validate("json", resolveConflictSchema),
    (c) => respond(c, resolveConflict(c.var, c.req.valid("json"))),
  )
  .get(
    "/responsibilities",
    peopleOnly,
    requirePermission("members.manage"),
    validate("query", listResponsibilitiesSchema),
    (c) => respond(c, listSingleOwner(c.var, c.req.valid("query"))),
  )
  .get("/timeline", validate("query", knowledgeTimelineSchema), (c) =>
    respond(c, listTimeline(c.var, c.req.valid("query"))),
  )
  .get("/insights", validate("query", knowledgeInsightsSchema), (c) =>
    respond(c, describeInsights(c.var, c.req.valid("query").days)),
  )
  .get("/proposals", validate("query", listProposalsSchema), (c) =>
    respond(c, listProposals(c.var, c.req.valid("query"))),
  )
  .post("/proposals", validate("json", createProposalSchema), (c) =>
    respond(c, createProposal(c.var, c.req.valid("json")), 201),
  )
  .get("/proposals/:id", (c) => respond(c, readProposal(c.var, c.req.param("id"))))
  .post("/proposals/:id", validate("json", changeProposalSchema), (c) =>
    respond(c, changeProposal(c.var, c.req.param("id"), c.req.valid("json"))),
  );

export const memoryDecisionRoutes = new Hono<AppEnv>()
  .use("/:slug/decision", requireOrganization, peopleOnly, requirePermission("memories.write"))
  .use("/:slug/decision-targets", requireOrganization, peopleOnly, requirePermission("memories.write"))
  .post("/:slug/decision", validate("json", knowledgeDecisionSchema), (c) =>
    respond(c, decide(c.var, c.req.param("slug"), c.req.valid("json"))),
  )
  .get("/:slug/decision-targets", validate("query", decisionTargetsSchema), (c) =>
    respond(c, listDecisionTargets(c.var, c.req.param("slug"), c.req.valid("query"))),
  );

export const skillVersionRoutes = new Hono<AppEnv>()
  .use("/:slug/versions/*", requireOrganization)
  .use("/:slug/restore", requireOrganization, peopleOnly, requirePermission("skills.write"))
  .use("/:slug/responsibility", requireOrganization, peopleOnly, requirePermission("skills.write"))
  .get("/:slug/versions", validate("query", paginationSchema), (c) =>
    respond(c, listSkillVersions(c.var, c.req.param("slug"), c.req.valid("query"))),
  )
  .get("/:slug/versions/:revision", (c) =>
    respond(c, readSkillVersion(c.var, c.req.param("slug"), Number(c.req.param("revision")) || 0)),
  )
  .post("/:slug/restore", validate("json", restoreSkillSchema), (c) =>
    respond(c, restoreSkill(c.var, c.req.param("slug"), c.req.valid("json"))),
  )
  .post("/:slug/responsibility", validate("json", skillResponsibilitySchema), (c) =>
    respond(c, changeResponsibility(c.var, c.req.param("slug"), c.req.valid("json"))),
  );
