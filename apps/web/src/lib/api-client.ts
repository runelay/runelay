import { type AppError, appError, type MeView, ORGANIZATION_HEADER, type Result } from "@runelay/shared";
import { ME_QUERY_KEY, queryClient } from "@/lib/query-client";
import { openUnlockGate, unlockHeaders } from "@/lib/unlock-gate";

const MAX_UNLOCKS = 3;

export class ApiError extends Error {
  readonly code: AppError["code"];
  readonly status: number;
  readonly retryAfter: number;

  constructor(error: AppError, retryAfter = 0) {
    super(error.message);
    this.code = error.code;
    this.status = error.status;
    this.retryAfter = retryAfter;
  }
}

const headersFor = (method: string, path: string, body: unknown) => {
  const organizationId = method === "GET" ? undefined : queryClient.getQueryData<MeView>(ME_QUERY_KEY)?.organization.id;
  return {
    ...(body === undefined ? {} : { "content-type": "application/json" }),
    ...(organizationId ? { [ORGANIZATION_HEADER]: organizationId } : {}),
    ...(method === "GET" ? {} : unlockHeaders(method, path)),
  };
};

const request = async <T>(
  method: string,
  path: string,
  body?: unknown,
  unlocks = 0,
  signal?: AbortSignal,
): Promise<T> => {
  const response = await fetch(`/v1${path}`, {
    method,
    signal,
    credentials: "include",
    headers: headersFor(method, path, body),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => null)) as Result<T> | null;
  if (!payload) throw new ApiError(appError("INTERNAL"));
  if (payload.error) {
    if (payload.error.code === "ORGANIZATION_CHANGED") void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
    if (unlocks < MAX_UNLOCKS && (await openUnlockGate(payload.error.code, path)))
      return request(method, path, body, unlocks + 1, signal);
    throw new ApiError(payload.error, Number(response.headers.get("retry-after")) || 0);
  }
  return payload.data;
};

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>("GET", path, undefined, 0, signal),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: <T>(path: string) => request<T>("DELETE", path),
};
