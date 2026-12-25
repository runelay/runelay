import { createSecretShareSchema, updateShareSettingsSchema } from "@runelay/shared";
import { Hono } from "hono";
import {
  refuseApiKeys,
  refuseBearer,
  requireOrganization,
  requireSession,
} from "@/modules/auth/middlewares/authenticate";
import { auditSessionWrite } from "@/modules/policies/middlewares/audit-session-write";
import { SECRET_SESSION_ONLY_MESSAGE } from "@/modules/secrets/constants/secret.constants";
import {
  SHARE_CREATE_LIMIT_PER_MINUTE,
  SHARE_OPEN_IP_LIMIT_PER_MINUTE,
  SHARE_OPEN_LINK_LIMIT_PER_MINUTE,
  SHARE_SETTINGS_SESSION_ONLY_MESSAGE,
} from "@/modules/secrets/constants/secret-share.constants";
import { requireExactOrigin } from "@/modules/secrets/middlewares/require-own-origin";
import {
  cancelSecretShare,
  createSecretShare,
  describeShareSettings,
  listSecretShares,
  openSecretShare,
  updateShareSettings,
} from "@/modules/secrets/services/secret-share.service";
import { respond, respondError } from "@/shared/http";
import { noStore } from "@/shared/middlewares/no-store";
import { limitKeys } from "@/shared/middlewares/rate-limit";
import type { AppEnv, SessionEnv } from "@/shared/types/app.types";
import { clientIp, rateLimitIp } from "@/shared/utils/client-ip";
import { validate } from "@/shared/validator";

export const secretSharesRoutes = new Hono<AppEnv>()
  .use("/:secretId/shares/*", requireOrganization, refuseApiKeys(SECRET_SESSION_ONLY_MESSAGE), noStore)
  .get("/:secretId/shares", (c) => {
    const { organizationId, userId } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    return respond(c, listSecretShares(organizationId, userId, c.req.param("secretId")));
  })
  .post("/:secretId/shares", requireExactOrigin, validate("json", createSecretShareSchema), (c) => {
    const { organizationId, userId, sessionId, unlockToken } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    const limited = limitKeys(c, [[`share-create:${userId}`, SHARE_CREATE_LIMIT_PER_MINUTE]]);
    if (limited) return limited;
    const caller = { userId, sessionId, unlockToken };
    return respond(c, createSecretShare(organizationId, caller, c.req.param("secretId"), c.req.valid("json")), 201);
  })
  .delete("/:secretId/shares/:id", (c) => {
    const { organizationId, userId } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    return respond(c, cancelSecretShare(organizationId, userId, c.req.param("secretId"), c.req.param("id")));
  });

export const openSharesRoutes = new Hono().post("/:id/open", noStore, async (c) => {
  const id = c.req.param("id");
  const address = clientIp(c);
  const ip = address ? rateLimitIp(address) : "unknown";
  const limited = limitKeys(c, [
    [`share-open:${ip}`, SHARE_OPEN_IP_LIMIT_PER_MINUTE],
    [`share-open:${ip}:${id}`, SHARE_OPEN_LINK_LIMIT_PER_MINUTE],
  ]);
  return limited ?? respond(c, openSecretShare(id, await c.req.json().catch(() => null)));
});

export const shareSettingsRoutes = new Hono<SessionEnv>()
  .use(refuseBearer(SHARE_SETTINGS_SESSION_ONLY_MESSAGE))
  .use(requireSession)
  .get("/", (c) => respond(c, describeShareSettings(c.var.organizationId, c.var.userId)))
  .patch("/", auditSessionWrite, validate("json", updateShareSettingsSchema), (c) =>
    respond(c, updateShareSettings(c.var.organizationId, c.var, c.req.valid("json").secretLinks)),
  );
