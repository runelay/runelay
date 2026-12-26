import { createHmac, randomBytes, randomInt } from "node:crypto";
import {
  type AccountSessionView,
  type AddProtectionDeviceInput,
  attempt,
  attemptSync,
  fail,
  ok,
  type ProtectionMethodAddedView,
  type ProtectionTokenView,
  type ProtectionView,
  RECOVERY_CODE_COUNT,
  type RecoveryCodesView,
  type Result,
  type SetupProofInput,
  type StartTotpInput,
  type TotpSetupView,
  type UnlockInput,
} from "@runelay/shared";
import { verifyPassword } from "better-auth/crypto";
import { env } from "@/config/env";
import { transact } from "@/db/transact";
import {
  DEVICE_KEY_MESSAGE,
  DEVICE_TAKEN_MESSAGE,
  DEVICES_FULL_MESSAGE,
  DEVICES_MAX,
  LAST_METHOD_MESSAGE,
  PROTECTION_ENABLED_MESSAGE,
  PROTECTION_TABLE,
  RECOVERY_CODE_BYTES,
  SETUP_CODE_DIGITS,
  SETUP_CODE_MAX_ATTEMPTS,
  SETUP_CODE_MESSAGE,
  SETUP_CODE_PURPOSE,
  SETUP_CODE_RESEND_MS,
  SETUP_CODE_TTL_MS,
  SETUP_CODE_WAIT_MESSAGE,
  SETUP_PASSWORD_MESSAGE,
  setupCodeLog,
  TOTP,
  TOTP_PENDING_MESSAGE,
  UNLOCK_TTL_MS,
} from "@/modules/protection/constants/protection.constants";
import {
  insertDevice,
  listDeviceKeys,
  listDeviceViews,
  revokeDeviceRow,
} from "@/modules/protection/repositories/device.repository";
import {
  activateTotp,
  clearTotp,
  countSetupAttempt,
  deleteSetupCode,
  deleteUnlocksByDevice,
  deleteUnlocksByMethod,
  deleteUnlocksByRecovery,
  deleteUnlocksByScope,
  enableProtection,
  ensureProtectionRow,
  findPasswordHash,
  findProtectionRow,
  findSetupCode,
  findUserEmail,
  listRecoveryHashes,
  replaceRecoveryCodes,
  savePendingTotp,
  saveSetupCode,
  useTotpStep,
  wipeProtection,
} from "@/modules/protection/repositories/protection.repository";
import {
  deleteOtherSessionRows,
  deleteSessionRow,
  listSessionRows,
} from "@/modules/protection/repositories/session.repository";
import { consumeChallenge, issueChallenge } from "@/modules/protection/services/challenge.service";
import {
  beginEnrollment,
  clearProofFailures,
  isProtected,
  mintUnlock,
  requireMethodAccess,
  requireProtectedUnlock,
  reserveProof,
  spendRecoveryCode,
} from "@/modules/protection/services/unlock.service";
import type { ActiveSession, NewUnlock } from "@/modules/protection/types/protection.types";
import { isDeviceKey } from "@/modules/protection/utils/device-signature";
import { matchTotpStep, sameText, toBase32, totpUri } from "@/modules/protection/utils/totp";
import { dropOwnerApprovals } from "@/modules/secrets/repositories/secret-request.repository";
import { notifySecretOwner } from "@/modules/secrets/services/secret-request-hub";
import { deriveKey, hashToken, seal, unseal } from "@/shared/crypto";

const isoIn = (ms: number) => new Date(Date.now() + ms).toISOString();

const nowIso = () => new Date().toISOString();

const sealContext = (userId: string) => ({ table: PROTECTION_TABLE, row: userId, organizationId: "" });

const hashSetupCode = (userId: string, code: string) =>
  createHmac("sha256", deriveKey(SETUP_CODE_PURPOSE)).update(`${userId}:${code}`).digest("hex");

const normalizeRecovery = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");

const hashRecovery = (code: string) => hashToken(normalizeRecovery(code));

const newRecoveryCodes = (userId: string) => {
  const codes = Array.from({ length: RECOVERY_CODE_COUNT }, () =>
    (toBase32(randomBytes(RECOVERY_CODE_BYTES)).match(/.{1,5}/g) ?? []).join("-"),
  );
  replaceRecoveryCodes(userId, codes.map(hashRecovery));
  return codes;
};

const viewOf = (userId: string): ProtectionView => {
  const row = findProtectionRow(userId);
  const devices = listDeviceViews(userId);
  const now = nowIso();
  const hasPassword = Boolean(findPasswordHash(userId));
  return {
    enabledAt: row?.enabledAt ?? null,
    hasPassword,
    methods: [...(row?.totpSealed ? (["totp"] as const) : []), ...(devices.length ? (["device"] as const) : [])],
    devices,
    recoveryLeft: listRecoveryHashes(userId).length,
    setupProof: hasPassword ? "password" : "log",
    lockedUntil: row?.lockedUntil && row.lockedUntil > now ? row.lockedUntil : null,
  };
};

export const describeProtection = (userId: string): Result<ProtectionView> =>
  attemptSync(() => viewOf(userId), "STORAGE_FAILED");

const ensureSetupOpen = (userId: string): Result<null> => {
  const active = isProtected(userId);
  if (active.error) return active;
  return active.data ? fail("CONFLICT", PROTECTION_ENABLED_MESSAGE) : ok(null);
};

export const sendSetupCode = ({ userId }: ActiveSession): Result<{ expiresAt: string }> =>
  transact(() => {
    const open = ensureSetupOpen(userId);
    if (open.error) return open;
    if (findPasswordHash(userId)) return fail("INVALID_INPUT", SETUP_PASSWORD_MESSAGE);
    const previous = findSetupCode(userId);
    if (previous && Date.parse(previous.createdAt) + SETUP_CODE_RESEND_MS > Date.now())
      return fail("RATE_LIMITED", SETUP_CODE_WAIT_MESSAGE);
    const code = randomInt(10 ** SETUP_CODE_DIGITS)
      .toString()
      .padStart(SETUP_CODE_DIGITS, "0");
    const expiresAt = isoIn(SETUP_CODE_TTL_MS);
    saveSetupCode(userId, hashSetupCode(userId, code), nowIso(), expiresAt);
    console.log(setupCodeLog(findUserEmail(userId), code));
    return ok({ expiresAt });
  });

const checkSetupCode = (userId: string, code: string): Result<boolean> =>
  attemptSync(() => {
    const stored = findSetupCode(userId);
    if (!stored || stored.expiresAt <= nowIso() || stored.attempts >= SETUP_CODE_MAX_ATTEMPTS) return false;
    countSetupAttempt(userId);
    return sameText(stored.hash, hashSetupCode(userId, code));
  }, "STORAGE_FAILED");

const checkSetupProof = async (userId: string, proof: SetupProofInput): Promise<Result<boolean>> => {
  const hash = attemptSync(() => findPasswordHash(userId), "STORAGE_FAILED");
  if (hash.error) return hash;
  if ("code" in proof)
    return hash.data ? fail("INVALID_INPUT", SETUP_PASSWORD_MESSAGE) : checkSetupCode(userId, proof.code);
  const stored = hash.data;
  if (!stored) return fail("INVALID_INPUT", SETUP_CODE_MESSAGE);
  return attempt(() => verifyPassword({ hash: stored, password: proof.password }), "INTERNAL");
};

export const proveIdentity = async (
  caller: ActiveSession,
  proof: SetupProofInput,
): Promise<Result<ProtectionTokenView>> => {
  const { userId } = caller;
  const open = ensureSetupOpen(userId);
  if (open.error) return open;
  const reserved = reserveProof(userId);
  if (reserved.error) return reserved;
  const proven = await checkSetupProof(userId, proof);
  if (proven.error) return proven;
  if (!proven.data) return fail("PROTECTION_PROOF_INVALID");
  return transact(() => {
    const stillOpen = ensureSetupOpen(userId);
    if (stillOpen.error) return stillOpen;
    clearProofFailures(userId);
    deleteSetupCode(userId);
    deleteUnlocksByScope(userId, "setup");
    return ok(mintUnlock(caller, { scope: "setup", method: "code" in proof ? "code" : "password" }));
  });
};

const finishMethod = (
  caller: ActiveSession,
  proof: Pick<NewUnlock, "method" | "deviceId">,
): ProtectionMethodAddedView => {
  const { userId } = caller;
  if (!enableProtection(userId, nowIso())) return { protection: viewOf(userId), recoveryCodes: null, unlock: null };
  deleteUnlocksByScope(userId, "setup");
  deleteSetupCode(userId);
  const recoveryCodes = newRecoveryCodes(userId);
  return { protection: viewOf(userId), recoveryCodes, unlock: mintUnlock(caller, { scope: "full", ...proof }) };
};

const openTotp = (userId: string, sealed: string): Result<Buffer> => {
  const secret = unseal<string>(sealed, sealContext(userId));
  return secret.error ? secret : ok(Buffer.from(secret.data, "base64"));
};

const findPendingTotp = ({ userId, sessionId }: ActiveSession) => {
  const row = findProtectionRow(userId);
  if (!row?.pendingTotpSealed || !row.pendingTotpExpiresAt) return null;
  if (row.pendingTotpSessionId !== sessionId || row.pendingTotpExpiresAt <= nowIso()) return null;
  return { secret: openTotp(userId, row.pendingTotpSealed), expiresAt: row.pendingTotpExpiresAt };
};

const createPendingTotp = ({ userId, sessionId }: ActiveSession) => {
  const secret = randomBytes(TOTP.secretBytes);
  const expiresAt = isoIn(UNLOCK_TTL_MS);
  ensureProtectionRow(userId);
  savePendingTotp(userId, seal(secret.toString("base64"), sealContext(userId)), sessionId, expiresAt);
  return { secret, expiresAt };
};

export const startTotp = (caller: ActiveSession, { renew }: StartTotpInput): Result<TotpSetupView> =>
  transact(() => {
    const allowed = beginEnrollment(caller, "totp-enrollment");
    if (allowed.error) return allowed;
    const pending = renew ? null : findPendingTotp(caller);
    const { secret, expiresAt } = pending?.secret.data
      ? { secret: pending.secret.data, expiresAt: pending.expiresAt }
      : createPendingTotp(caller);
    const encoded = toBase32(secret);
    return ok({ secret: encoded, uri: totpUri(env.PUBLIC_URL, findUserEmail(caller.userId), encoded), expiresAt });
  });

export const confirmTotp = (caller: ActiveSession, code: string): Result<ProtectionMethodAddedView> => {
  const { userId } = caller;
  const allowed = requireMethodAccess(caller, "totp-enrollment");
  if (allowed.error) return allowed;
  const reserved = reserveProof(userId);
  if (reserved.error) return reserved;
  return transact(() => {
    const pending = findPendingTotp(caller);
    if (!pending) return fail("CONFLICT", TOTP_PENDING_MESSAGE);
    const { secret } = pending;
    if (secret.error) return secret;
    const step = matchTotpStep(secret.data, code, 0);
    if (step === null) return fail("PROTECTION_PROOF_INVALID");
    const spent = spendRecoveryCode(caller);
    if (spent.error) return spent;
    clearProofFailures(userId);
    activateTotp(userId, step);
    deleteUnlocksByMethod(userId, "totp");
    return ok(finishMethod(caller, { method: "totp" }));
  });
};

export const startEnrollment = (caller: ActiveSession) => {
  const allowed = beginEnrollment(caller, "device-enrollment");
  return allowed.error ? allowed : issueChallenge(caller, { action: "enroll" });
};

export const addDevice = (
  caller: ActiveSession,
  input: AddProtectionDeviceInput,
): Result<ProtectionMethodAddedView> => {
  if (!isDeviceKey(input.publicKey)) return fail("INVALID_INPUT", DEVICE_KEY_MESSAGE);
  const { userId } = caller;
  return transact(() => {
    const allowed = requireMethodAccess(caller, "device-enrollment");
    if (allowed.error) return allowed;
    const devices = listDeviceKeys(userId);
    if (devices.some(({ publicKey }) => publicKey === input.publicKey))
      return fail("ALREADY_EXISTS", DEVICE_TAKEN_MESSAGE);
    if (devices.length >= DEVICES_MAX) return fail("CONFLICT", DEVICES_FULL_MESSAGE);
    const signed = consumeChallenge(caller, input, { action: "enroll" }, input.publicKey);
    if (signed.error) return signed;
    const spent = spendRecoveryCode(caller);
    if (spent.error) return spent;
    ensureProtectionRow(userId);
    const deviceId = crypto.randomUUID();
    insertDevice(userId, deviceId, input, nowIso());
    return ok(finishMethod(caller, { method: "device", deviceId }));
  });
};

const ensureWayBack = (userId: string): Result<ProtectionView> => {
  const view = viewOf(userId);
  return view.methods.length || view.recoveryLeft ? ok(view) : fail("CONFLICT", LAST_METHOD_MESSAGE);
};

const changeMethods = (caller: ActiveSession, change: () => Result<null>): Result<ProtectionView> =>
  transact(() => {
    const active = isProtected(caller.userId);
    if (active.error) return active;
    if (!active.data) return fail("PROTECTION_REQUIRED");
    const allowed = requireMethodAccess(caller, "full");
    if (allowed.error) return allowed;
    const changed = change();
    return changed.error ? changed : ensureWayBack(caller.userId);
  });

export const removeTotp = (caller: ActiveSession): Result<ProtectionView> =>
  changeMethods(caller, () => {
    clearTotp(caller.userId);
    deleteUnlocksByMethod(caller.userId, "totp");
    return ok(null);
  });

export const revokeDevice = (caller: ActiveSession, id: string): Result<ProtectionView> => {
  const { userId } = caller;
  const revoked = changeMethods(caller, () => {
    if (!revokeDeviceRow(userId, id, nowIso())) return fail("PROTECTION_DEVICE_NOT_FOUND");
    deleteUnlocksByDevice(userId, id);
    dropOwnerApprovals(userId);
    return ok(null);
  });
  if (!revoked.error) notifySecretOwner(userId);
  return revoked;
};

export const renewRecoveryCodes = (caller: ActiveSession): Result<RecoveryCodesView> =>
  transact(() => {
    const allowed = requireProtectedUnlock(caller);
    if (allowed.error) return allowed;
    deleteUnlocksByScope(caller.userId, "methods");
    return ok({ recoveryCodes: newRecoveryCodes(caller.userId) });
  });

export const disableProtection = (caller: ActiveSession): Result<ProtectionView> =>
  transact(() => {
    const allowed = requireProtectedUnlock(caller);
    if (allowed.error) return allowed;
    wipeProtection(caller.userId);
    return ok(viewOf(caller.userId));
  });

export const startUnlock = (caller: ActiveSession) => {
  const active = isProtected(caller.userId);
  if (active.error) return active;
  return active.data ? issueChallenge(caller, { action: "unlock" }) : fail("PROTECTION_REQUIRED");
};

const unlockWithTotp = (caller: ActiveSession, code: string): Result<ProtectionTokenView> => {
  const { userId } = caller;
  const reserved = reserveProof(userId);
  if (reserved.error) return reserved;
  return transact(() => {
    const row = findProtectionRow(userId);
    if (!row?.totpSealed) return fail("PROTECTION_PROOF_INVALID");
    const secret = openTotp(userId, row.totpSealed);
    if (secret.error) return secret;
    const step = matchTotpStep(secret.data, code, row.totpLastStep);
    if (step === null || !useTotpStep(userId, step)) return fail("PROTECTION_PROOF_INVALID");
    clearProofFailures(userId);
    return ok(mintUnlock(caller, { scope: "full", method: "totp" }));
  });
};

export const unlock = (caller: ActiveSession, input: UnlockInput): Result<ProtectionTokenView> => {
  const active = isProtected(caller.userId);
  if (active.error) return active;
  if (!active.data) return fail("PROTECTION_REQUIRED");
  if (input.method === "totp") return unlockWithTotp(caller, input.code);
  return transact(() => {
    const signed = consumeChallenge(caller, input, { action: "unlock" });
    if (signed.error) return signed;
    return ok(mintUnlock(caller, { scope: "full", method: "device", deviceId: signed.data }));
  });
};

export const recover = (caller: ActiveSession, code: string): Result<ProtectionTokenView> => {
  const { userId } = caller;
  const active = isProtected(userId);
  if (active.error) return active;
  if (!active.data) return fail("PROTECTION_REQUIRED");
  const reserved = reserveProof(userId);
  if (reserved.error) return reserved;
  return transact(() => {
    const candidate = hashRecovery(code);
    const matches = listRecoveryHashes(userId).filter((hash) => sameText(hash, candidate));
    if (matches.length === 0) return fail("PROTECTION_PROOF_INVALID");
    clearProofFailures(userId);
    deleteUnlocksByRecovery(userId, candidate);
    return ok(mintUnlock(caller, { scope: "methods", method: "recovery", recoveryHash: candidate }));
  });
};

export const listAccountSessions = ({ userId, sessionId }: ActiveSession): Result<{ items: AccountSessionView[] }> =>
  attemptSync(
    () => ({ items: listSessionRows(userId).map((row) => ({ ...row, current: row.id === sessionId })) }),
    "STORAGE_FAILED",
  );

export const signOutSession = ({ userId }: ActiveSession, id: string): Result<null> =>
  transact(() => (deleteSessionRow(userId, id) ? ok(null) : fail("SESSION_NOT_FOUND")));

export const signOutOtherSessions = ({ userId, sessionId }: ActiveSession): Result<{ signedOut: number }> =>
  transact(() => ok({ signedOut: deleteOtherSessionRows(userId, sessionId) }));
