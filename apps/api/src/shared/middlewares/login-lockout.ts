import { ERROR_CATALOG } from "@runelay/shared";
import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import { env } from "@/config/env";
import {
  CREDENTIAL_PATH,
  EVICTION_TARGET_RATIO,
  JSON_MEDIA_TYPE,
  LOGIN_LOCKOUT,
} from "@/shared/constants/edge.constants";
import { rejectTooMany } from "@/shared/middlewares/rate-limit";
import { clientIp, rateLimitIp } from "@/shared/utils/client-ip";

type LoginState = { failures: number; lastFailure: number; lockedUntil: number };

const states = new Map<string, LoginState>();
const inFlight = new Map<string, number>();
let sweptAt = 0;

const sweep = (now: number) => {
  if (now - sweptAt < LOGIN_LOCKOUT.sweepEveryMs && states.size < LOGIN_LOCKOUT.maxAccounts) return;
  sweptAt = now;
  for (const [account, state] of states) {
    if (state.lockedUntil <= now && now - state.lastFailure >= LOGIN_LOCKOUT.failureWindowMs) states.delete(account);
  }
  for (const account of states.keys()) {
    if (states.size <= LOGIN_LOCKOUT.maxAccounts * EVICTION_TARGET_RATIO) break;
    states.delete(account);
  }
};

export const lockoutFor = (failures: number, max = env.RUNELAY_LOGIN_MAX_FAILURES) =>
  failures < max ? 0 : Math.min(LOGIN_LOCKOUT.baseMs * 2 ** (failures - max), LOGIN_LOCKOUT.maxMs);

export const recordLoginFailure = (account: string, now = Date.now(), max = env.RUNELAY_LOGIN_MAX_FAILURES) => {
  const previous = states.get(account);
  const failures = previous && now - previous.lastFailure < LOGIN_LOCKOUT.failureWindowMs ? previous.failures + 1 : 1;
  const lockout = lockoutFor(failures, max);
  states.delete(account);
  states.set(account, { failures, lastFailure: now, lockedUntil: lockout ? now + lockout : 0 });
};

export const lockedFor = (account: string, now = Date.now()) => {
  sweep(now);
  const lockedUntil = states.get(account)?.lockedUntil ?? 0;
  return lockedUntil > now ? Math.ceil((lockedUntil - now) / 1000) : 0;
};

export const clearLoginFailures = (account: string) => states.delete(account);

export const trackedLoginAccounts = () => states.size;

const accountOf = async (request: Request) => {
  const payload = (await request
    .clone()
    .json()
    .catch(() => null)) as { email?: unknown } | null;
  return typeof payload?.email === "string" ? payload.email.trim().toLowerCase() : null;
};

const rejectInput = (c: Context, status: 400 | 415) =>
  c.json({ code: "INVALID_INPUT", message: ERROR_CATALOG.INVALID_INPUT.message }, status);

const reserveAttempt = (account: string, limit: number) => {
  const pending = inFlight.get(account) ?? 0;
  if (pending >= limit) return false;
  inFlight.set(account, pending + 1);
  return true;
};

const releaseAttempt = (account: string) => {
  const pending = (inFlight.get(account) ?? 1) - 1;
  if (pending > 0) inFlight.set(account, pending);
  else inFlight.delete(account);
};

export const credentialJsonOnly = createMiddleware(async (c, next) => {
  if (c.req.method !== "POST" || !CREDENTIAL_PATH.test(c.req.path)) return next();
  const mediaType = c.req.header("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (mediaType !== JSON_MEDIA_TYPE) return rejectInput(c, 415);
  return next();
});

type LoginAttempt = { response: Response; outcome: "refused" | "accepted" | "skipped" };

export const limitLogin = async (c: Context, account: string, attempt: () => Promise<LoginAttempt>) => {
  const address = clientIp(c);
  const pair = `${account}|${address ? rateLimitIp(address) : "unknown"}`;
  const retryAfter = Math.max(lockedFor(pair), lockedFor(account));
  if (retryAfter) return rejectTooMany(c, "LOGIN_LOCKED", retryAfter);
  if (!reserveAttempt(pair, LOGIN_LOCKOUT.maxInFlight))
    return rejectTooMany(c, "LOGIN_LOCKED", LOGIN_LOCKOUT.inFlightRetryAfterSeconds);
  try {
    if (!reserveAttempt(account, LOGIN_LOCKOUT.maxInFlight * LOGIN_LOCKOUT.accountFactor))
      return rejectTooMany(c, "LOGIN_LOCKED", LOGIN_LOCKOUT.inFlightRetryAfterSeconds);
    try {
      const { response, outcome } = await attempt();
      if (outcome === "refused") {
        recordLoginFailure(pair);
        recordLoginFailure(account, Date.now(), env.RUNELAY_LOGIN_MAX_FAILURES * LOGIN_LOCKOUT.accountFactor);
      } else if (outcome === "accepted") {
        clearLoginFailures(pair);
        clearLoginFailures(account);
      }
      return response;
    } finally {
      releaseAttempt(account);
    }
  } finally {
    releaseAttempt(pair);
  }
};

export const loginLockout = createMiddleware(async (c, next) => {
  if (c.req.method !== "POST") return next();
  const account = await accountOf(c.req.raw);
  if (!account) return rejectInput(c, 400);
  return limitLogin(c, account, async () => {
    await next();
    const outcome = c.res.status === 401 ? "refused" : c.res.ok ? "accepted" : "skipped";
    return { response: c.res, outcome };
  });
});
