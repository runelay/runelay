import { createMiddleware } from "hono/factory";
import { env } from "@/config/env";
import { SECRET_ORIGIN_MESSAGE } from "@/modules/secrets/constants/secret-request.constants";
import { respondError } from "@/shared/http";

const isOwnOrigin = (origin: string | undefined) => origin === new URL(env.PUBLIC_URL).origin;

export const requireOwnOrigin = createMiddleware(async (c, next) => {
  const origin = c.req.header("origin");
  if (origin !== undefined && !isOwnOrigin(origin)) return respondError(c, "FORBIDDEN", SECRET_ORIGIN_MESSAGE);
  await next();
});

export const requireExactOrigin = createMiddleware(async (c, next) => {
  if (!isOwnOrigin(c.req.header("origin"))) return respondError(c, "FORBIDDEN", SECRET_ORIGIN_MESSAGE);
  await next();
});
