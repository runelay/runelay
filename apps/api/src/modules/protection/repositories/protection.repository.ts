import { db } from "@/db/connection";
import type { ProtectionRow, SetupCodeRow } from "@/modules/protection/types/protection.types";

const LIVE_SESSION = `SELECT 1 FROM "session" s WHERE s.id = protection_unlocks.session_id
  AND s.userId = protection_unlocks.user_id AND julianday(s.expiresAt) > julianday('now')`;

export const findProtectionRow = (userId: string): ProtectionRow | null =>
  db
    .query<ProtectionRow, [string]>(
      `SELECT enabled_at AS enabledAt, totp_sealed AS totpSealed, totp_last_step AS totpLastStep,
         pending_totp_sealed AS pendingTotpSealed, pending_totp_session_id AS pendingTotpSessionId,
         pending_totp_expires_at AS pendingTotpExpiresAt, failures, locked_until AS lockedUntil
       FROM user_protection WHERE user_id = ?`,
    )
    .get(userId);

export const hasProtection = (userId: string) => Boolean(findProtectionRow(userId)?.enabledAt);

export const ensureProtectionRow = (userId: string) =>
  db.query("INSERT OR IGNORE INTO user_protection (user_id) VALUES (?)").run(userId);

export const saveFailures = (userId: string, failures: number, lockedUntil: string | null) =>
  db
    .query("UPDATE user_protection SET failures = ?, locked_until = ? WHERE user_id = ?")
    .run(failures, lockedUntil, userId);

export const savePendingTotp = (userId: string, sealed: string, sessionId: string, expiresAt: string) =>
  db
    .query(
      `UPDATE user_protection SET pending_totp_sealed = ?, pending_totp_session_id = ?, pending_totp_expires_at = ?
       WHERE user_id = ?`,
    )
    .run(sealed, sessionId, expiresAt, userId);

export const activateTotp = (userId: string, step: number) =>
  db
    .query(
      `UPDATE user_protection SET totp_sealed = pending_totp_sealed, totp_last_step = ?, pending_totp_sealed = NULL,
         pending_totp_session_id = NULL, pending_totp_expires_at = NULL WHERE user_id = ?`,
    )
    .run(step, userId);

export const useTotpStep = (userId: string, step: number) =>
  db
    .query("UPDATE user_protection SET totp_last_step = ?1 WHERE user_id = ?2 AND totp_last_step < ?1")
    .run(step, userId).changes > 0;

export const clearTotp = (userId: string) =>
  db.query("UPDATE user_protection SET totp_sealed = NULL WHERE user_id = ? AND totp_sealed IS NOT NULL").run(userId)
    .changes > 0;

export const enableProtection = (userId: string, now: string) =>
  db.query("UPDATE user_protection SET enabled_at = ? WHERE user_id = ? AND enabled_at IS NULL").run(now, userId)
    .changes > 0;

export const findSetupCode = (userId: string): SetupCodeRow | null =>
  db
    .query<SetupCodeRow, [string]>(
      `SELECT hash, attempts, created_at AS createdAt, expires_at AS expiresAt
       FROM protection_setup_codes WHERE user_id = ?`,
    )
    .get(userId);

export const saveSetupCode = (userId: string, hash: string, createdAt: string, expiresAt: string) =>
  db
    .query(
      `INSERT OR REPLACE INTO protection_setup_codes (user_id, hash, attempts, created_at, expires_at)
       VALUES (?, ?, 0, ?, ?)`,
    )
    .run(userId, hash, createdAt, expiresAt);

export const countSetupAttempt = (userId: string) =>
  db.query("UPDATE protection_setup_codes SET attempts = attempts + 1 WHERE user_id = ?").run(userId);

export const deleteSetupCode = (userId: string) =>
  db.query("DELETE FROM protection_setup_codes WHERE user_id = ?").run(userId);

export const replaceRecoveryCodes = (userId: string, hashes: string[]) => {
  db.query("DELETE FROM recovery_codes WHERE user_id = ?").run(userId);
  const insert = db.query("INSERT INTO recovery_codes (user_id, hash) VALUES (?, ?)");
  for (const hash of hashes) insert.run(userId, hash);
};

export const listRecoveryHashes = (userId: string): string[] =>
  db
    .query<{ hash: string }, [string]>("SELECT hash FROM recovery_codes WHERE user_id = ? AND used_at IS NULL")
    .all(userId)
    .map(({ hash }) => hash);

export const useRecoveryCode = (userId: string, hash: string, now: string) =>
  db
    .query("UPDATE recovery_codes SET used_at = ? WHERE user_id = ? AND hash = ? AND used_at IS NULL")
    .run(now, userId, hash).changes > 0;

export const insertUnlock = (row: {
  tokenHash: string;
  userId: string;
  sessionId: string;
  scope: string;
  method: string;
  deviceId: string | null;
  recoveryHash: string | null;
  now: string;
  expiresAt: string;
}) => {
  db.query("DELETE FROM protection_unlocks WHERE expires_at <= ?").run(row.now);
  db.query(
    `INSERT INTO protection_unlocks (token_hash, user_id, session_id, scope, method, device_id, recovery_hash, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(row.tokenHash, row.userId, row.sessionId, row.scope, row.method, row.deviceId, row.recoveryHash, row.expiresAt);
};

export const findUnlockRecovery = (tokenHash: string): string | null =>
  db
    .query<{ hash: string | null }, [string]>(
      "SELECT recovery_hash AS hash FROM protection_unlocks WHERE token_hash = ?",
    )
    .get(tokenHash)?.hash ?? null;

export const deleteUnlocksByRecovery = (userId: string, recoveryHash: string) =>
  db.query("DELETE FROM protection_unlocks WHERE user_id = ? AND recovery_hash = ?").run(userId, recoveryHash);

export const findUnlockScope = (
  tokenHash: string,
  userId: string,
  sessionId: string,
  now: string,
): string | undefined =>
  db
    .query<{ scope: string }, [string, string, string, string]>(
      `SELECT COALESCE(enrollment, scope) AS scope FROM protection_unlocks
       WHERE token_hash = ? AND user_id = ? AND session_id = ? AND expires_at > ? AND EXISTS (${LIVE_SESSION})`,
    )
    .get(tokenHash, userId, sessionId, now)?.scope;

export const transitionUnlock = (tokenHash: string, scope: string, next?: string) => {
  const result = next
    ? db
        .query(
          "UPDATE protection_unlocks SET scope = 'setup', enrollment = ? WHERE token_hash = ? AND scope = ? AND enrollment IS NULL",
        )
        .run(next, tokenHash, scope)
    : db
        .query("DELETE FROM protection_unlocks WHERE token_hash = ? AND COALESCE(enrollment, scope) = ?")
        .run(tokenHash, scope);
  return result.changes === 1;
};

export const deleteSessionUnlocks = (userId: string, sessionId: string) =>
  db.query("DELETE FROM protection_unlocks WHERE user_id = ? AND session_id = ?").run(userId, sessionId);

export const deleteUnlocksByMethod = (userId: string, method: string) =>
  db.query("DELETE FROM protection_unlocks WHERE user_id = ? AND method = ?").run(userId, method);

export const deleteUnlocksByDevice = (userId: string, deviceId: string) =>
  db.query("DELETE FROM protection_unlocks WHERE user_id = ? AND device_id = ?").run(userId, deviceId);

export const deleteUnlocksByScope = (userId: string, scope: string) =>
  db.query("DELETE FROM protection_unlocks WHERE user_id = ? AND scope = ?").run(userId, scope);

const USER_TABLES = [
  "user_protection",
  "user_devices",
  "recovery_codes",
  "protection_unlocks",
  "protection_challenges",
  "protection_setup_codes",
] as const;

export const wipeProtection = db.transaction((userId: string) => {
  for (const table of USER_TABLES) db.query(`DELETE FROM ${table} WHERE user_id = ?`).run(userId);
});

export const findPasswordHash = (userId: string): string | null =>
  db
    .query<{ password: string | null }, [string]>(
      `SELECT password FROM "account" WHERE userId = ? AND providerId = 'credential'`,
    )
    .get(userId)?.password ?? null;

export const replacePasswordHash = (userId: string, previous: string, next: string) =>
  db
    .query(
      `UPDATE "account" SET password = ?, updatedAt = ?
       WHERE userId = ? AND providerId = 'credential' AND password = ?`,
    )
    .run(next, new Date().toISOString(), userId, previous).changes > 0;

export const findUserEmail = (userId: string): string =>
  db.query<{ email: string }, [string]>(`SELECT email FROM "user" WHERE id = ?`).get(userId)?.email ?? "";
