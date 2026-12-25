import { upgradeWebSocket } from "@hono/bun";
import { approveSecretRequestSchema, deviceProofSchema } from "@runelay/shared";
import { Hono } from "hono";
import { refuseBearer, requireAccount } from "@/modules/auth/middlewares/authenticate";
import { SECRET_SESSION_ONLY_MESSAGE } from "@/modules/secrets/constants/secret.constants";
import { SECRET_SOCKET_UPGRADE_MESSAGE } from "@/modules/secrets/constants/secret-request.constants";
import { requireOwnOrigin } from "@/modules/secrets/middlewares/require-own-origin";
import {
  approveSecretRequest,
  denySecretRequest,
  getSecretRequest,
  listSecretRequests,
} from "@/modules/secrets/services/secret-request.service";
import { secretSocketEvents } from "@/modules/secrets/services/secret-request-hub";
import { respond, respondError } from "@/shared/http";
import type { AccountEnv } from "@/shared/types/app.types";

export const secretRequestsRoutes = new Hono<AccountEnv>()
  .use(refuseBearer(SECRET_SESSION_ONLY_MESSAGE))
  .use(requireAccount)
  .get("/", (c) => respond(c, listSecretRequests(c.var.userId)))
  .get("/stream", requireOwnOrigin, async (c) => {
    if (c.req.header("upgrade")?.toLowerCase() !== "websocket")
      return respondError(c, "INVALID_INPUT", SECRET_SOCKET_UPGRADE_MESSAGE);
    return upgradeWebSocket(c, secretSocketEvents(c.var.userId));
  })
  .get("/:id", (c) => respond(c, getSecretRequest(c.var.userId, c.req.param("id"))))
  .post("/:id/approve", requireOwnOrigin, async (c) => {
    const input = approveSecretRequestSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!input.success) return respondError(c, "INVALID_INPUT");
    const proof = deviceProofSchema.safeParse(input.data).data ?? null;
    return respond(c, approveSecretRequest(c.var, c.req.param("id"), proof));
  })
  .post("/:id/deny", requireOwnOrigin, (c) => respond(c, denySecretRequest(c.var.userId, c.req.param("id"))));
