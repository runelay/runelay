import { randomBytes } from "node:crypto";
import { attemptSync, fail, ok, type ProtectionTokenView, type Result } from "@runelay/shared";
import { transact } from "@/db/transact";
import { PROOF_LOCK_MS, PROOF_MAX_FAILURES, UNLOCK_TTL_MS } from "@/modules/protection/constants/protection.constants";
import {
  deleteSessionUnlocks,
  deleteUnlocksByRecovery,
  ensureProtectionRow,
  findProtectionRow,
  findUnlockRecovery,
  findUnlockScope,
  insertUnlock,
  saveFailures,
  transitionUnlock,
  useRecoveryCode,
} from "@/modules/protection/repositories/protection.repository";
import type { ActiveSession, NewUnlock, SessionCaller, UnlockScope } from "@/modules/protection/types/protection.types";
import { hashToken } from "@/shared/crypto";

export const isProtected = (userId: string): Result<boolean> =>
  attemptSync(() => Boolean(findProtectionRow(userId)?.enabledAt), "STORAGE_FAILED");

type Enrollment = "totp-enrollment" | "device-enrollment";

const requireScope = (
  { userId, sessionId, unlockToken }: SessionCaller,
  scopes: readonly UnlockScope[],
  next?: Enrollment,
): Result<null> => {
  if (!sessionId || !unlockToken) return fail("UNLOCK_REQUIRED");
  const hash = hashToken(unlockToken);
  const allowed = attemptSync(() => {
    const scope = findUnlockScope(hash, userId, sessionId, new Date().toISOString());
    if (!scope || !scopes.some((allowed) => allowed === scope)) return false;
    return scope === "methods" || scope === "setup" || transitionUnlock(hash, scope, next);
  }, "STORAGE_FAILED");
  if (allowed.error) return allowed;
  return allowed.data ? ok(null) : fail("UNLOCK_REQUIRED");
};

export const requireUnlock = (caller: SessionCaller): Result<null> => {
  const active = isProtected(caller.userId);
  if (active.error) return active;
  return active.data ? requireScope(caller, ["full"]) : ok(null);
};

export const requireProtectedUnlock = (caller: SessionCaller): Result<null> => {
  const active = isProtected(caller.userId);
  if (active.error) return active;
  return active.data ? requireScope(caller, ["full"]) : fail("PROTECTION_REQUIRED");
};

export const beginEnrollment = (caller: SessionCaller, next: Enrollment): Result<null> => {
  const active = isProtected(caller.userId);
  if (active.error) return active;
  return active.data ? requireScope(caller, ["full", "methods"], next) : requireScope(caller, ["setup"]);
};

export const requireMethodAccess = (caller: SessionCaller, scope: Enrollment | "full"): Result<null> => {
  const active = isProtected(caller.userId);
  if (active.error) return active;
  return requireScope(caller, active.data ? [scope, "full", "methods"] : ["setup"]);
};

export const reserveProof = (userId: string, now = Date.now()): Result<null> =>
  transact(() => {
    ensureProtectionRow(userId);
    const row = findProtectionRow(userId);
    const lockedUntil = row?.lockedUntil ? Date.parse(row.lockedUntil) : 0;
    if (lockedUntil > now) return fail("PROTECTION_LOCKED");
    const failures = (lockedUntil ? 0 : (row?.failures ?? 0)) + 1;
    const locks = failures >= PROOF_MAX_FAILURES;
    saveFailures(userId, failures, locks ? new Date(now + PROOF_LOCK_MS).toISOString() : null);
    return ok(null);
  });

export const clearProofFailures = (userId: string) => saveFailures(userId, 0, null);

export const mintUnlock = (
  { userId, sessionId }: ActiveSession,
  { scope, method, deviceId = null, recoveryHash = null }: NewUnlock,
): ProtectionTokenView => {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  const expiresAt = new Date(now + UNLOCK_TTL_MS).toISOString();
  insertUnlock({
    tokenHash: hashToken(token),
    userId,
    sessionId,
    scope,
    method,
    deviceId,
    recoveryHash,
    now: new Date(now).toISOString(),
    expiresAt,
  });
  return { token, expiresAt };
};

export const spendRecoveryCode = ({ userId, unlockToken }: SessionCaller): Result<null> => {
  const recoveryHash = unlockToken ? findUnlockRecovery(hashToken(unlockToken)) : null;
  if (!recoveryHash) return ok(null);
  if (!useRecoveryCode(userId, recoveryHash, new Date().toISOString())) return fail("UNLOCK_REQUIRED");
  deleteUnlocksByRecovery(userId, recoveryHash);
  return ok(null);
};

export const lockSession = ({ userId, sessionId }: ActiveSession): Result<null> =>
  transact(() => {
    deleteSessionUnlocks(userId, sessionId);
    return ok(null);
  });
