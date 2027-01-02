import { type BunWebSocketData, websocket } from "@hono/bun";
import { appError } from "@runelay/shared";
import { app } from "@/app";
import { env } from "@/config/env";
import { backfillApiKeyNames } from "@/modules/activity/repositories/activity.repository";
import { startHistoryRetention } from "@/modules/activity/services/retention.service";
import { backfillApiKeyOwners } from "@/modules/api-keys/repositories/api-key.repository";
import { migrateAuth } from "@/modules/auth/lib/migrate-auth";
import { setupUrl } from "@/modules/auth/lib/setup-token";
import { countUsers } from "@/modules/auth/repositories/user.repository";
import { startPublicCatalog } from "@/modules/catalog/services/public-catalog.service";
import { startKnowledgeMaintenance } from "@/modules/knowledge/services/maintenance.service";
import { SECRET_SOCKET_MAX_PAYLOAD_BYTES } from "@/modules/secrets/constants/secret-request.constants";
import { startShareSweep } from "@/modules/shares/services/share.service";
import { rehashSourceUrls } from "@/modules/sources/repositories/source.repository";
import { startTelemetry } from "@/modules/system/services/telemetry.service";
import { hasRecentRequest } from "@/shared/middlewares/access-log";
import { describeError } from "@/shared/utils/safe-error";

const logError = (error: unknown) => console.error(describeError(error));

const stopOnError = (error: unknown) => {
  logError(error);
  process.exit(1);
};

process.on("uncaughtException", stopOnError);
process.on("unhandledRejection", stopOnError);

await migrateAuth();
backfillApiKeyOwners();
backfillApiKeyNames();
rehashSourceUrls();

const server = Bun.serve<BunWebSocketData>({
  hostname: env.HOST,
  port: env.PORT,
  idleTimeout: env.RUNELAY_IDLE_TIMEOUT_SECONDS,
  maxRequestBodySize: Math.max(env.RUNELAY_BODY_LIMIT_BYTES, env.RUNELAY_IMPORT_BODY_LIMIT_BYTES),
  development: false,
  fetch: app.fetch,
  error: (error) => {
    logError(error);
    return Response.json({ data: null, error: appError("INTERNAL") }, { status: 500 });
  },
  websocket: { ...websocket, maxPayloadLength: SECRET_SOCKET_MAX_PAYLOAD_BYTES },
});

const isBusy = () => server.pendingRequests > 0 || hasRecentRequest();

startPublicCatalog();
startShareSweep();
startKnowledgeMaintenance(isBusy);
startHistoryRetention(isBusy);
startTelemetry();

console.log(`runelay em ${env.PUBLIC_URL} · API em /v1 · MCP em /v1/mcp`);

if (countUsers() === 0) {
  console.log(`\nPrimeiro acesso: crie a conta dona por este link (só ele funciona):\n${setupUrl()}\n`);
}
