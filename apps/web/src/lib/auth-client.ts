import { createAuthClient } from "better-auth/client";

export const authClient = createAuthClient({ baseURL: window.location.origin, basePath: "/v1/auth" });

export const retryAfterOf = ({ status, headers }: Response) =>
  status === 429 ? Number(headers.get("retry-after")) || 0 : 0;
