import { serveStatic } from "@hono/bun";
import { Hono } from "hono";
import { compress } from "hono/compress";
import { HTTPException } from "hono/http-exception";
import { env } from "@/config/env";
import { activityRoutes, onboardingRoutes, toolsRoutes } from "@/modules/activity/routes/activity.routes";
import { agentSettingsRoutes } from "@/modules/agent-settings/routes/agent-settings.routes";
import { apiKeysRoutes } from "@/modules/api-keys/routes/api-keys.routes";
import { authRoutes } from "@/modules/auth/routes/auth.routes";
import { passwordRoutes } from "@/modules/auth/routes/password.routes";
import { catalogRoutes } from "@/modules/catalog/routes/catalog.routes";
import { cliRoutes } from "@/modules/cli/routes/cli.routes";
import { contextRoutes } from "@/modules/context/routes/context.routes";
import { gatewayRoutes } from "@/modules/gateway/routes/gateway.routes";
import { googleFilesRoutes } from "@/modules/google/routes/google-files.routes";
import { knowledgeRoutes, memoryDecisionRoutes, skillVersionRoutes } from "@/modules/knowledge/routes/knowledge.routes";
import { memoriesRoutes } from "@/modules/memories/routes/memories.routes";
import { memoryFoldersRoutes } from "@/modules/memory-folders/routes/memory-folders.routes";
import { oauthRoutes } from "@/modules/oauth/routes/oauth.routes";
import { meRoutes, organizationsRoutes } from "@/modules/organizations/routes/organizations.routes";
import { rolesRoutes } from "@/modules/organizations/routes/role.routes";
import { invitationsRoutes, membersRoutes, teamInvitationsRoutes } from "@/modules/organizations/routes/team.routes";
import { approvalsRoutes } from "@/modules/policies/routes/approvals.routes";
import { policiesRoutes } from "@/modules/policies/routes/policies.routes";
import { protectionRoutes } from "@/modules/protection/routes/protection.routes";
import { secretRequestsRoutes } from "@/modules/secrets/routes/secret-requests.routes";
import { secretVaultsRoutes } from "@/modules/secrets/routes/secret-vaults.routes";
import { secretsRoutes } from "@/modules/secrets/routes/secrets.routes";
import { itemSharesRoutes, shareSettingsRoutes, sharesRoutes } from "@/modules/shares/routes/shares.routes";
import { skillsRoutes } from "@/modules/skills/routes/skills.routes";
import { sourcesRoutes } from "@/modules/sources/routes/sources.routes";
import { systemRoutes } from "@/modules/system/routes/system.routes";
import { AUTH_PATH_PREFIX, SHARE_PAGE_PREFIX, SIGN_IN_PATH } from "@/shared/constants/edge.constants";
import { respondError } from "@/shared/http";
import { accessLog } from "@/shared/middlewares/access-log";
import { requestBodyLimit } from "@/shared/middlewares/body-limit";
import { credentialJsonOnly, loginLockout } from "@/shared/middlewares/login-lockout";
import { noStore } from "@/shared/middlewares/no-store";
import { publicRateLimit } from "@/shared/middlewares/rate-limit";
import { securityHeaders, sharePage } from "@/shared/middlewares/security-headers";
import { sharePreview } from "@/shared/middlewares/share-preview";
import { describeError } from "@/shared/utils/safe-error";

const v1 = new Hono()
  .route("/auth/change-password", passwordRoutes)
  .route("/", authRoutes)
  .route("/me", meRoutes)
  .route("/organizations/members", membersRoutes)
  .route("/organizations/invitations", teamInvitationsRoutes)
  .route("/organizations/roles", rolesRoutes)
  .route("/organizations", organizationsRoutes)
  .route("/invitations", invitationsRoutes)
  .route("/sources", sourcesRoutes)
  .route("/catalog", catalogRoutes)
  .route("/api-keys", apiKeysRoutes)
  .route("/cli", cliRoutes)
  .route("/oauth", oauthRoutes)
  .route("/google", googleFilesRoutes)
  .route("/memories", itemSharesRoutes("memory"))
  .route("/memories", memoryDecisionRoutes)
  .route("/memories", memoriesRoutes)
  .route("/memory-folders", memoryFoldersRoutes)
  .route("/skills", itemSharesRoutes("skill"))
  .route("/skills", skillVersionRoutes)
  .route("/skills", skillsRoutes)
  .route("/secrets/requests", secretRequestsRoutes)
  .route("/secrets/vaults", secretVaultsRoutes)
  .route("/secrets", itemSharesRoutes("secret"))
  .route("/secrets", secretsRoutes)
  .route("/shares", sharesRoutes)
  .route("/protection", protectionRoutes)
  .route("/policies", policiesRoutes)
  .route("/approvals", approvalsRoutes)
  .route("/settings/agents", agentSettingsRoutes)
  .route("/settings/sharing", shareSettingsRoutes)
  .route("/context", contextRoutes)
  .route("/knowledge", knowledgeRoutes)
  .route("/activity", activityRoutes)
  .route("/onboarding", onboardingRoutes)
  .route("/tools", toolsRoutes)
  .route("/system", systemRoutes)
  .route("/mcp", gatewayRoutes);

export const app = new Hono()
  .use(accessLog)
  .use(securityHeaders)
  .get("/health", (c) => c.text("ok"))
  .use("/v1/*", publicRateLimit)
  .use("/v1/*", requestBodyLimit)
  .use(`${AUTH_PATH_PREFIX}*`, credentialJsonOnly)
  .use(SIGN_IN_PATH, loginLockout)
  .route("/v1", v1)
  .all("/v1/*", (c) => respondError(c, "NOT_FOUND"))
  .use("/assets/*", compress())
  .use("/assets/*", async (c, next) => {
    await next();
    if (c.res.ok && !c.res.headers.get("content-type")?.startsWith("text/html"))
      c.header("Cache-Control", "public, max-age=31536000, immutable");
  })
  .use(`${SHARE_PAGE_PREFIX}*`, noStore, sharePage, sharePreview)
  .use("*", serveStatic({ root: env.WEB_DIST }))
  .get("*", serveStatic({ root: env.WEB_DIST, path: "index.html" }))
  .notFound((c) => respondError(c, "NOT_FOUND"))
  .onError((error, c) => {
    if (error instanceof HTTPException && error.status < 500) return respondError(c, "INVALID_INPUT");
    console.error(describeError(error));
    return respondError(c, "INTERNAL");
  });

export type AppType = typeof app;
