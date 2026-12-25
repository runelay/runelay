import { type BunWebSocketData, websocket } from "@hono/bun";
import { app } from "@/app";
import { env } from "@/config/env";
import { backfillApiKeyOwners } from "@/modules/api-keys/repositories/api-key.repository";
import { migrateAuth } from "@/modules/auth/lib/migrate-auth";
import { setupUrl } from "@/modules/auth/lib/setup-token";
import { countUsers } from "@/modules/auth/repositories/user.repository";
import { startCommunityCatalog } from "@/modules/catalog/services/community-catalog.service";
import { SECRET_SOCKET_MAX_PAYLOAD_BYTES } from "@/modules/secrets/constants/secret-request.constants";
import { rehashSourceUrls } from "@/modules/sources/repositories/source.repository";
import { startTelemetry } from "@/modules/system/services/telemetry.service";

await migrateAuth();
backfillApiKeyOwners();
rehashSourceUrls();

Bun.serve<BunWebSocketData>({
  hostname: env.HOST,
  port: env.PORT,
  idleTimeout: env.RUNELAY_IDLE_TIMEOUT_SECONDS,
  maxRequestBodySize: Math.max(env.RUNELAY_BODY_LIMIT_BYTES, env.RUNELAY_IMPORT_BODY_LIMIT_BYTES),
  fetch: app.fetch,
  websocket: { ...websocket, maxPayloadLength: SECRET_SOCKET_MAX_PAYLOAD_BYTES },
});

startCommunityCatalog();
startTelemetry();

console.log(`runelay em ${env.PUBLIC_URL} · API em /v1 · MCP em /v1/mcp`);

if (countUsers() === 0) {
  console.log(`\nPrimeiro acesso: crie a conta dona por este link (só ele funciona):\n${setupUrl()}\n`);
}
