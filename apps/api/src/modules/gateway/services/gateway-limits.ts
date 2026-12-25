import { attemptSync, fail, ok, type Result } from "@runelay/shared";
import {
  EXECUTE_CONCURRENCY,
  MCP_RATE_WINDOW_MS,
  SANDBOX_MESSAGES,
  SECRET_WAIT_CONCURRENCY,
} from "@/modules/gateway/constants/sandbox.constants";

const createSlots = ({ perOrganization, perProcess }: typeof EXECUTE_CONCURRENCY) => {
  const takenByOrganization = new Map<string, number>();
  let takenTotal = 0;

  return (organizationId: string): Result<() => void> => {
    const taken = takenByOrganization.get(organizationId) ?? 0;
    if (taken >= perOrganization) return fail("RATE_LIMITED", SANDBOX_MESSAGES.busyOrganization);
    if (takenTotal >= perProcess) return fail("RATE_LIMITED", SANDBOX_MESSAGES.busyServer);
    takenByOrganization.set(organizationId, taken + 1);
    takenTotal += 1;
    let released = false;
    return ok(() => {
      if (released) return;
      released = true;
      takenTotal -= 1;
      const left = (takenByOrganization.get(organizationId) ?? 1) - 1;
      if (left > 0) takenByOrganization.set(organizationId, left);
      else takenByOrganization.delete(organizationId);
    });
  };
};

export const acquireExecuteSlot = createSlots(EXECUTE_CONCURRENCY);

export const acquireSecretWaitSlot = createSlots(SECRET_WAIT_CONCURRENCY);

const messageWindows = new Map<string, number[]>();
let sweptAt = 0;

const sweep = (now: number) => {
  if (now - sweptAt < MCP_RATE_WINDOW_MS) return;
  sweptAt = now;
  for (const [key, hits] of messageWindows) {
    if (hits.every((at) => now - at >= MCP_RATE_WINDOW_MS)) messageWindows.delete(key);
  }
};

export const trackedMessageKeys = () => messageWindows.size;

export const consumeMessages = (key: string, count: number, limit: number, now = performance.now()) => {
  sweep(now);
  const recent = messageWindows.get(key) ?? [];
  let kept = 0;
  for (const at of recent) {
    if (now - at < MCP_RATE_WINDOW_MS) recent[kept++] = at;
  }
  recent.length = kept;
  if (recent.length + count > limit) {
    if (!recent.length) messageWindows.delete(key);
    const oldest = recent[0] ?? now;
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((MCP_RATE_WINDOW_MS - (now - oldest)) / 1000)) };
  }
  for (let index = 0; index < count; index += 1) recent.push(now);
  messageWindows.set(key, recent);
  return { allowed: true, retryAfter: 0 };
};

export const countMessages = (request: Request, body: string): number => {
  if (request.method !== "POST" || !request.headers.get("content-type")?.includes("json")) return 1;
  const payload = attemptSync((): unknown => JSON.parse(body), "INVALID_INPUT").data;
  return Array.isArray(payload) ? Math.max(1, payload.length) : 1;
};
