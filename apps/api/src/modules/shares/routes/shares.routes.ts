import { createShareSchemaFor, importShareSchema, type ShareKind, updateShareSettingsSchema } from "@runelay/shared";
import { Hono } from "hono";
import {
  refuseApiKeys,
  refuseBearer,
  requireOrganization,
  requireSession,
} from "@/modules/auth/middlewares/authenticate";
import { auditSessionWrite } from "@/modules/policies/middlewares/audit-session-write";
import { requireExactOrigin } from "@/modules/secrets/middlewares/require-own-origin";
import {
  SHARE_CREATE_LIMIT_PER_MINUTE,
  SHARE_IMPORT_LIMIT_PER_MINUTE,
  SHARE_OPEN_IP_LIMIT_PER_MINUTE,
  SHARE_OPEN_LINK_LIMIT_PER_MINUTE,
  SHARE_SESSION_ONLY_MESSAGE,
  SHARE_SETTINGS_SESSION_ONLY_MESSAGE,
} from "@/modules/shares/constants/share.constants";
import {
  cancelShare,
  createShare,
  describeShareSettings,
  listShares,
  openShareLink,
  updateShareSettings,
} from "@/modules/shares/services/share.service";
import { importShare } from "@/modules/shares/services/share-import.service";
import { respond, respondError } from "@/shared/http";
import { noStore } from "@/shared/middlewares/no-store";
import { limitKeys } from "@/shared/middlewares/rate-limit";
import type { AppEnv, SessionEnv } from "@/shared/types/app.types";
import { clientIp, rateLimitIp } from "@/shared/utils/client-ip";
import { validate } from "@/shared/validator";

export const itemSharesRoutes = (kind: ShareKind) =>
  new Hono<AppEnv>()
    .use("/:item/shares/*", requireOrganization, refuseApiKeys(SHARE_SESSION_ONLY_MESSAGE), noStore)
    .get("/:item/shares", (c) => {
      const { organizationId, userId } = c.var;
      if (!userId) return respondError(c, "SESSION_REQUIRED");
      return respond(c, listShares(organizationId, userId, kind, c.req.param("item")));
    })
    .post("/:item/shares", requireExactOrigin, validate("json", createShareSchemaFor(kind)), (c) => {
      const { organizationId, userId, sessionId, unlockToken } = c.var;
      if (!userId) return respondError(c, "SESSION_REQUIRED");
      const limited = limitKeys(c, [[`share-create:${userId}`, SHARE_CREATE_LIMIT_PER_MINUTE]]);
      if (limited) return limited;
      const caller = { userId, sessionId, unlockToken };
      return respond(c, createShare(organizationId, caller, kind, c.req.param("item"), c.req.valid("json")), 201);
    })
    .delete("/:item/shares/:id", (c) => {
      const { organizationId, userId } = c.var;
      if (!userId) return respondError(c, "SESSION_REQUIRED");
      return respond(c, cancelShare(organizationId, userId, kind, c.req.param("item"), c.req.param("id")));
    });

const openRoute = new Hono().post("/:id/open", noStore, async (c) => {
  const id = c.req.param("id");
  const address = clientIp(c);
  const ip = address ? rateLimitIp(address) : "unknown";
  const limited = limitKeys(c, [
    [`share-open:${ip}`, SHARE_OPEN_IP_LIMIT_PER_MINUTE],
    [`share-open:${ip}:${id}`, SHARE_OPEN_LINK_LIMIT_PER_MINUTE],
  ]);
  return limited ?? respond(c, openShareLink(id, await c.req.json().catch(() => null)));
});

const importRoute = new Hono<SessionEnv>().post(
  "/import",
  noStore,
  refuseBearer(SHARE_SESSION_ONLY_MESSAGE),
  requireSession,
  requireExactOrigin,
  validate("json", importShareSchema),
  async (c) => {
    const { organizationId, userId } = c.var;
    const limited = limitKeys(c, [[`share-import:${userId}`, SHARE_IMPORT_LIMIT_PER_MINUTE]]);
    return limited ?? respond(c, await importShare(organizationId, userId, c.req.valid("json")));
  },
);

export const sharesRoutes = new Hono().route("/", importRoute).route("/", openRoute);

export const shareSettingsRoutes = new Hono<SessionEnv>()
  .use(refuseBearer(SHARE_SETTINGS_SESSION_ONLY_MESSAGE))
  .use(requireSession)
  .get("/", (c) => respond(c, describeShareSettings(c.var.organizationId, c.var.userId)))
  .patch("/", auditSessionWrite, validate("json", updateShareSettingsSchema), (c) =>
    respond(c, updateShareSettings(c.var.organizationId, c.var, c.req.valid("json").shareLinks)),
  );
