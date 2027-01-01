import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { type Context, Hono } from "hono";
import { env } from "@/config/env";
import { requireOrganization } from "@/modules/auth/middlewares/authenticate";
import { EXECUTE_TIMEOUT_MS } from "@/modules/gateway/constants/gateway.constants";
import { MCP_BATCH_LIMIT, SANDBOX_MESSAGES } from "@/modules/gateway/constants/sandbox.constants";
import { createGatewayServer } from "@/modules/gateway/mcp/gateway.server";
import { respondToCall, streamableCall } from "@/modules/gateway/mcp/slow-call";
import { trackOutput } from "@/modules/gateway/mcp/track-output";
import { consumeMessages, countMessages } from "@/modules/gateway/services/gateway-limits";
import { SECRET_WAIT_BUDGET_MS } from "@/modules/secrets/constants/secret-request.constants";
import { respondError } from "@/shared/http";
import type { AppEnv } from "@/shared/types/app.types";

type IdleServer = { timeout?: (request: Request, seconds: number) => void };

const keepAliveForSecretWait = (c: Context<AppEnv>) => {
  const idleSeconds = env.RUNELAY_IDLE_TIMEOUT_SECONDS;
  if (idleSeconds * 1_000 >= EXECUTE_TIMEOUT_MS) return;
  const seconds = idleSeconds + Math.ceil(SECRET_WAIT_BUDGET_MS / 1_000);
  (c.env as IdleServer | undefined)?.timeout?.(c.req.raw, seconds);
};

export const gatewayRoutes = new Hono<AppEnv>()
  .post("/", requireOrganization, async (c) => {
    const body = await c.req.raw.text().catch(() => "");
    const messages = countMessages(c.req.raw, body);
    if (messages > MCP_BATCH_LIMIT)
      return respondError(c, "INVALID_INPUT", SANDBOX_MESSAGES.batchTooLarge(MCP_BATCH_LIMIT));
    const limit = consumeMessages(
      c.var.apiKeyId ?? c.var.viewerId ?? c.var.organizationId,
      messages,
      env.RUNELAY_RATE_LIMIT_PER_MINUTE,
    );
    if (!limit.allowed) {
      c.header("retry-after", String(limit.retryAfter));
      return respondError(c, "RATE_LIMITED");
    }
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    const caller = { organizationId: c.var.organizationId, apiKeyId: c.var.apiKeyId, viewerId: c.var.viewerId };
    trackOutput(transport, caller);
    keepAliveForSecretWait(c);
    const request = c.req.raw;
    const id = streamableCall(request.headers.get("accept") ?? "", body);
    if (id === null) {
      await createGatewayServer(caller, request.signal).connect(transport);
      return transport.handleRequest(new Request(request, { body }));
    }
    const controller = new AbortController();
    const abort = () => controller.abort();
    const detach = () => request.signal.removeEventListener("abort", abort);
    if (request.signal.aborted) abort();
    else request.signal.addEventListener("abort", abort, { once: true });
    try {
      await createGatewayServer(caller, controller.signal).connect(transport);
      return await respondToCall(
        transport.handleRequest(new Request(request, { body, signal: controller.signal })),
        id,
        detach,
      );
    } finally {
      detach();
    }
  })
  .all("/", requireOrganization, (c) => {
    c.header("Allow", "POST");
    return c.json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed." }, id: null }, 405);
  });
