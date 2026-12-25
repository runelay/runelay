import { createMiddleware } from "hono/factory";
import { env } from "@/config/env";
import { SECRET_ORIGIN_MESSAGE } from "@/modules/secrets/constants/secret-request.constants";
import { respondError } from "@/shared/http";
import type { AccountEnv } from "@/shared/types/app.types";

export const requireOwnOrigin = createMiddleware<AccountEnv>(async (c, next) => {
  const origin = c.req.header("origin");
  if (origin !== undefined && origin !== new URL(env.PUBLIC_URL).origin)
    return respondError(c, "FORBIDDEN", SECRET_ORIGIN_MESSAGE);
  await next();
});
