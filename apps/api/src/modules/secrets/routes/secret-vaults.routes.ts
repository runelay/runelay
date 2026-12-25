import { createSecretVaultSchema, updateSecretVaultSchema } from "@runelay/shared";
import { Hono } from "hono";
import { refuseApiKeys, requireOrganization } from "@/modules/auth/middlewares/authenticate";
import { SECRET_SESSION_ONLY_MESSAGE } from "@/modules/secrets/constants/secret.constants";
import {
  createSecretVault,
  deleteSecretVault,
  listSecretVaults,
  updateSecretVault,
} from "@/modules/secrets/services/secret-vault.service";
import { respond, respondError } from "@/shared/http";
import type { AppEnv } from "@/shared/types/app.types";
import { validate } from "@/shared/validator";

export const secretVaultsRoutes = new Hono<AppEnv>()
  .use(requireOrganization)
  .use(refuseApiKeys(SECRET_SESSION_ONLY_MESSAGE))
  .get("/", (c) => {
    const { organizationId, userId } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    return respond(c, listSecretVaults(organizationId, userId));
  })
  .post("/", validate("json", createSecretVaultSchema), (c) => {
    const { organizationId, userId, sessionId, unlockToken } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    return respond(c, createSecretVault(organizationId, { userId, sessionId, unlockToken }, c.req.valid("json")), 201);
  })
  .patch("/:id", validate("json", updateSecretVaultSchema), (c) => {
    const { organizationId, userId, sessionId, unlockToken } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    return respond(
      c,
      updateSecretVault(organizationId, { userId, sessionId, unlockToken }, c.req.param("id"), c.req.valid("json")),
    );
  })
  .delete("/:id", (c) => {
    const { organizationId, userId } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    return respond(c, deleteSecretVault(organizationId, userId, c.req.param("id")));
  });
