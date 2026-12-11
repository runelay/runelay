import { createMiddleware } from "hono/factory";
import { recordAuditEvent } from "@/modules/api-keys/repositories/audit.repository";
import type { AppEnv } from "@/shared/types/app.types";
import { clientIp } from "@/shared/utils/client-ip";

export const auditSessionWrite = createMiddleware<AppEnv>(async (c, next) => {
  await next();
  if (c.var.authMethod !== "session") return;
  recordAuditEvent({
    organizationId: c.var.organizationId,
    apiKeyId: null,
    method: c.req.method,
    path: c.req.path,
    status: c.res.status,
    ip: clientIp(c),
  });
});
