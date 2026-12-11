import { createMiddleware } from "hono/factory";
import { ensureGovernance } from "@/modules/policies/services/governance-access.service";
import type { GovernanceAccess } from "@/modules/policies/types/policy.types";
import { respond } from "@/shared/http";
import type { AppEnv } from "@/shared/types/app.types";

export const requireGovernance = (access: GovernanceAccess) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const allowed = ensureGovernance(c.var.organizationId, c.var.viewerId, c.var.authMethod !== "session", access);
    if (allowed.error) return respond(c, allowed);
    await next();
  });
