import type { AddProtectionDeviceInput, ProtectionDeviceView } from "@runelay/shared";
import { db } from "@/db/connection";
import type { ChallengeRow, DeviceRow } from "@/modules/protection/types/protection.types";

export const listDeviceViews = (userId: string): ProtectionDeviceView[] =>
  db
    .query<ProtectionDeviceView, [string]>(
      `SELECT id, name, platform, created_at AS createdAt, last_used_at AS lastUsedAt
       FROM user_devices WHERE user_id = ? AND revoked_at IS NULL ORDER BY created_at, id`,
    )
    .all(userId);

export const listDeviceKeys = (userId: string): DeviceRow[] =>
  db
    .query<DeviceRow, [string]>(
      "SELECT id, public_key AS publicKey FROM user_devices WHERE user_id = ? AND revoked_at IS NULL",
    )
    .all(userId);

export const insertDevice = (
  userId: string,
  id: string,
  { name, platform, publicKey }: AddProtectionDeviceInput,
  now: string,
) =>
  db
    .query("INSERT INTO user_devices (id, user_id, name, platform, public_key, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(id, userId, name, platform, publicKey, now);

export const touchDevice = (id: string, now: string) =>
  db.query("UPDATE user_devices SET last_used_at = ? WHERE id = ?").run(now, id);

export const revokeDeviceRow = (userId: string, id: string, now: string) =>
  db
    .query("UPDATE user_devices SET revoked_at = ? WHERE user_id = ? AND id = ? AND revoked_at IS NULL")
    .run(now, userId, id).changes > 0;

export const insertChallenge = (
  userId: string,
  sessionId: string,
  { id, action, subjectId, fields, nonce }: ChallengeRow,
  now: string,
  expiresAt: string,
) => {
  db.query("DELETE FROM protection_challenges WHERE expires_at <= ?").run(now);
  db.query(
    `INSERT INTO protection_challenges (id, user_id, session_id, action, subject_id, fields, nonce, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, sessionId, action, subjectId, fields, nonce, expiresAt);
};

export const findLiveChallenge = (userId: string, sessionId: string, id: string, now: string): ChallengeRow | null =>
  db
    .query<ChallengeRow, [string, string, string, string]>(
      `SELECT id, action, subject_id AS subjectId, fields, nonce FROM protection_challenges
       WHERE id = ? AND user_id = ? AND session_id = ? AND used_at IS NULL AND expires_at > ?`,
    )
    .get(id, userId, sessionId, now);

export const useChallenge = (id: string, now: string) =>
  db.query("UPDATE protection_challenges SET used_at = ? WHERE id = ? AND used_at IS NULL").run(now, id).changes > 0;
