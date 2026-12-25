import { createSecretSchema, listSecretsSchema, revealSecretSchema, updateSecretSchema } from "@runelay/shared";
import { Hono } from "hono";
import { refuseApiKeys, requireOrganization } from "@/modules/auth/middlewares/authenticate";
import { REVEAL_LIMIT_PER_MINUTE } from "@/modules/protection/constants/protection.constants";
import {
  SECRET_GRANTED_KEY_ONLY_MESSAGE,
  SECRET_SESSION_ONLY_MESSAGE,
} from "@/modules/secrets/constants/secret.constants";
import { requireExactOrigin } from "@/modules/secrets/middlewares/require-own-origin";
import {
  createSecret,
  deleteSecret,
  getSecret,
  listGrantedSecrets,
  listSecrets,
  revealSecret,
  updateSecret,
} from "@/modules/secrets/services/secret.service";
import { respond, respondError } from "@/shared/http";
import { noStore } from "@/shared/middlewares/no-store";
import { limitKeys } from "@/shared/middlewares/rate-limit";
import type { AppEnv } from "@/shared/types/app.types";
import { validate } from "@/shared/validator";

export const secretsRoutes = new Hono<AppEnv>()
  .use(requireOrganization)
  .get("/granted", (c) => {
    if (!c.var.apiKeyId) return respondError(c, "FORBIDDEN", SECRET_GRANTED_KEY_ONLY_MESSAGE);
    return respond(c, listGrantedSecrets(c.var.organizationId, c.var.apiKeyId));
  })
  .use(refuseApiKeys(SECRET_SESSION_ONLY_MESSAGE))
  .get("/", validate("query", listSecretsSchema), (c) => {
    const { organizationId, userId } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    return respond(c, listSecrets(organizationId, userId, c.req.valid("query")));
  })
  .get("/:id", (c) => {
    const { organizationId, userId } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    return respond(c, getSecret(organizationId, userId, c.req.param("id")));
  })
  .post("/", validate("json", createSecretSchema), (c) => {
    const { organizationId, userId } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    return respond(c, createSecret(organizationId, userId, c.req.valid("json")), 201);
  })
  .post("/:id/reveal", noStore, requireExactOrigin, validate("json", revealSecretSchema), (c) => {
    const { organizationId, userId, sessionId, unlockToken } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    const limited = limitKeys(c, [[`reveal:${userId}`, REVEAL_LIMIT_PER_MINUTE]]);
    if (limited) return limited;
    const caller = { userId, sessionId, unlockToken };
    return respond(c, revealSecret(organizationId, caller, c.req.param("id"), c.req.valid("json")));
  })
  .patch("/:id", validate("json", updateSecretSchema), (c) => {
    const { organizationId, userId, sessionId, unlockToken } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    return respond(
      c,
      updateSecret(organizationId, { userId, sessionId, unlockToken }, c.req.param("id"), c.req.valid("json")),
    );
  })
  .delete("/:id", (c) => {
    const { organizationId, userId } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    return respond(c, deleteSecret(organizationId, userId, c.req.param("id")));
  });
