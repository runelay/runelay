import { consentSchema, denyApprovalSchema, listApprovalsSchema } from "@runelay/shared";
import { type Context, Hono } from "hono";
import { refuseApiKeys, requireOrganization } from "@/modules/auth/middlewares/authenticate";
import { APPROVAL_DECIDE_ACCESS } from "@/modules/policies/constants/policy.constants";
import { auditSessionWrite } from "@/modules/policies/middlewares/audit-session-write";
import { requireGovernance } from "@/modules/policies/middlewares/require-governance";
import {
  answerServiceQuestion,
  approveApproval,
  denyApproval,
  getApproval,
  listApprovals,
} from "@/modules/policies/services/approval.service";
import { respond } from "@/shared/http";
import type { AppEnv } from "@/shared/types/app.types";
import { validate } from "@/shared/validator";

const canDecide = requireGovernance(APPROVAL_DECIDE_ACCESS);

const deciderOf = (c: Context<AppEnv>) => ({ userId: c.var.viewerId ?? "", apiKeyId: c.var.apiKeyId });

export const approvalsRoutes = new Hono<AppEnv>()
  .use(requireOrganization)
  .get("/", validate("query", listApprovalsSchema), (c) =>
    respond(
      c,
      listApprovals(c.var.organizationId, c.var.viewerId, c.req.valid("query"), c.var.authMethod === "session"),
    ),
  )
  .get("/:id", (c) =>
    respond(c, getApproval(c.var.organizationId, c.var.viewerId, c.req.param("id"), c.var.authMethod === "session")),
  )
  .post("/:id/consent", auditSessionWrite, refuseApiKeys(), validate("json", consentSchema), (c) =>
    respond(c, answerServiceQuestion(c.var.organizationId, c.req.param("id"), deciderOf(c), c.req.valid("json").allow)),
  )
  .post("/:id/approve", auditSessionWrite, canDecide, (c) =>
    respond(c, approveApproval(c.var.organizationId, c.req.param("id"), deciderOf(c))),
  )
  .post("/:id/deny", auditSessionWrite, canDecide, validate("json", denyApprovalSchema), (c) =>
    respond(c, denyApproval(c.var.organizationId, c.req.param("id"), deciderOf(c), c.req.valid("json").reason)),
  );
