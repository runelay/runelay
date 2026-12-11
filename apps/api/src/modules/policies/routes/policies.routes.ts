import { createPolicySchema, updatePolicySchema } from "@runelay/shared";
import { Hono } from "hono";
import { requireOrganization } from "@/modules/auth/middlewares/authenticate";
import { POLICY_WRITE_ACCESS } from "@/modules/policies/constants/policy.constants";
import { auditSessionWrite } from "@/modules/policies/middlewares/audit-session-write";
import { requireGovernance } from "@/modules/policies/middlewares/require-governance";
import {
  createPolicy,
  deletePolicy,
  getPolicy,
  listPolicies,
  updatePolicy,
} from "@/modules/policies/services/policy.service";
import { respond } from "@/shared/http";
import type { AppEnv } from "@/shared/types/app.types";
import { validate } from "@/shared/validator";

const canManage = requireGovernance(POLICY_WRITE_ACCESS);

export const policiesRoutes = new Hono<AppEnv>()
  .use(requireOrganization)
  .get("/", (c) => respond(c, listPolicies(c.var.organizationId)))
  .get("/:id", (c) => respond(c, getPolicy(c.var.organizationId, c.req.param("id"))))
  .post("/", auditSessionWrite, canManage, validate("json", createPolicySchema), (c) =>
    respond(c, createPolicy(c.var.organizationId, c.req.valid("json"), c.var.viewerId), 201),
  )
  .patch("/:id", auditSessionWrite, canManage, validate("json", updatePolicySchema), (c) =>
    respond(c, updatePolicy(c.var.organizationId, c.req.param("id"), c.req.valid("json"))),
  )
  .delete("/:id", auditSessionWrite, canManage, (c) =>
    respond(c, deletePolicy(c.var.organizationId, c.req.param("id"))),
  );
