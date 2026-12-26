import {
  addProtectionDeviceSchema,
  confirmTotpSchema,
  createProtectionChallengeSchema,
  fail,
  recoverProtectionSchema,
  setupProofSchema,
  startTotpSchema,
  unlockSchema,
} from "@runelay/shared";
import { Hono } from "hono";
import { refuseBearer, requireAccount } from "@/modules/auth/middlewares/authenticate";
import { PROTECTION_KEYS_MESSAGE } from "@/modules/protection/constants/protection.constants";
import {
  addDevice,
  confirmTotp,
  describeProtection,
  disableProtection,
  listAccountSessions,
  proveIdentity,
  recover,
  removeTotp,
  renewRecoveryCodes,
  revokeDevice,
  sendSetupCode,
  signOutOtherSessions,
  signOutSession,
  startEnrollment,
  startTotp,
  startUnlock,
  unlock,
} from "@/modules/protection/services/protection.service";
import { lockSession } from "@/modules/protection/services/unlock.service";
import { requireOwnOrigin } from "@/modules/secrets/middlewares/require-own-origin";
import { startApproval } from "@/modules/secrets/services/secret-request.service";
import { respond } from "@/shared/http";
import { noStore } from "@/shared/middlewares/no-store";
import type { AccountEnv } from "@/shared/types/app.types";
import { validate } from "@/shared/validator";

export const protectionRoutes = new Hono<AccountEnv>()
  .use(refuseBearer(PROTECTION_KEYS_MESSAGE))
  .use(requireAccount)
  .use(noStore)
  .get("/", (c) => respond(c, describeProtection(c.var.userId)))
  .get("/sessions", (c) => respond(c, listAccountSessions(c.var)))
  .use(requireOwnOrigin)
  .delete("/sessions", (c) => respond(c, signOutOtherSessions(c.var)))
  .delete("/sessions/:id", (c) => respond(c, signOutSession(c.var, c.req.param("id"))))
  .post("/setup/code", (c) => respond(c, sendSetupCode(c.var), 201))
  .post("/setup/verify", validate("json", setupProofSchema), async (c) =>
    respond(c, await proveIdentity(c.var, c.req.valid("json"))),
  )
  .post("/totp", async (c) => {
    const input = startTotpSchema.safeParse(await c.req.json().catch(() => ({})));
    return respond(c, input.success ? startTotp(c.var, input.data) : fail("INVALID_INPUT"), 201);
  })
  .post("/totp/confirm", validate("json", confirmTotpSchema), (c) =>
    respond(c, confirmTotp(c.var, c.req.valid("json").code)),
  )
  .delete("/totp", (c) => respond(c, removeTotp(c.var)))
  .post("/devices", validate("json", addProtectionDeviceSchema), (c) =>
    respond(c, addDevice(c.var, c.req.valid("json")), 201),
  )
  .delete("/devices/:id", (c) => respond(c, revokeDevice(c.var, c.req.param("id"))))
  .post("/recovery-codes", (c) => respond(c, renewRecoveryCodes(c.var), 201))
  .post("/unlock", validate("json", unlockSchema), (c) => respond(c, unlock(c.var, c.req.valid("json"))))
  .post("/lock", (c) => respond(c, lockSession(c.var)))
  .post("/recover", validate("json", recoverProtectionSchema), (c) =>
    respond(c, recover(c.var, c.req.valid("json").code)),
  )
  .post("/challenges", validate("json", createProtectionChallengeSchema), (c) => {
    const input = c.req.valid("json");
    if (input.action === "approve") return respond(c, startApproval(c.var, input.requestId), 201);
    return respond(c, input.action === "enroll" ? startEnrollment(c.var) : startUnlock(c.var), 201);
  })
  .delete("/", (c) => respond(c, disableProtection(c.var)));
