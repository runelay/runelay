import { attemptSync, type Result, type SecretApproval, type SecretRequestView } from "@runelay/shared";
import { db } from "@/db/connection";
import {
  SECRET_APPROVAL_GONE_MESSAGE,
  SECRET_REQUEST_LIST_LIMIT,
  SECRET_REQUEST_SELECT,
} from "@/modules/secrets/constants/secret-request.constants";
import type { SecretRequestKey } from "@/modules/secrets/types/secret.types";

const KEY_WHERE = "organization_id = ? AND secret_id = ? AND api_key_id = ? AND owner_id = ?";

type KeyParams = [string, string, string, string];

const keyParams = ({ organizationId, secretId, apiKeyId, ownerId }: SecretRequestKey): KeyParams => [
  organizationId,
  secretId,
  apiKeyId,
  ownerId,
];

export const expireSecretRequests = (ownerId: string, now: string): Result<number> =>
  attemptSync(
    () =>
      db
        .query(
          `UPDATE secret_requests SET status = 'expired'
           WHERE owner_id = ? AND status IN ('pending', 'approved') AND expires_at <= ?`,
        )
        .run(ownerId, now).changes,
    "STORAGE_FAILED",
  );

export const dropLiveRequests = (organizationId: string, secretId: string) =>
  db
    .query(
      `UPDATE secret_requests SET status = 'expired'
       WHERE organization_id = ? AND secret_id = ? AND status IN ('pending', 'approved')`,
    )
    .run(organizationId, secretId);

export const deleteSecretRequests = (organizationId: string, secretId: string) =>
  db.query("DELETE FROM secret_requests WHERE organization_id = ? AND secret_id = ?").run(organizationId, secretId);

export const deleteKeyRequests = (organizationId: string, apiKeyId: string): string[] =>
  db
    .query<{ ownerId: string }, [string, string]>(
      "DELETE FROM secret_requests WHERE organization_id = ? AND api_key_id = ? RETURNING owner_id AS ownerId",
    )
    .all(organizationId, apiKeyId)
    .map(({ ownerId }) => ownerId);

export const listRequestOwners = (organizationId: string): Result<string[]> =>
  attemptSync(
    () =>
      db
        .query<{ ownerId: string }, [string]>(
          `SELECT DISTINCT owner_id AS ownerId FROM secret_requests
           WHERE organization_id = ? AND status IN ('pending', 'approved')`,
        )
        .all(organizationId)
        .map(({ ownerId }) => ownerId),
    "STORAGE_FAILED",
  );

export const hasApprovedRequest = (key: SecretRequestKey, now: string): Result<boolean> =>
  attemptSync(
    () =>
      db
        .query<unknown, [...KeyParams, string]>(
          `SELECT 1 FROM secret_requests WHERE ${KEY_WHERE} AND status = 'approved' AND expires_at > ?`,
        )
        .get(...keyParams(key), now) !== null,
    "STORAGE_FAILED",
  );

const consumeApprovedRow = (key: SecretRequestKey, now: string) =>
  db
    .query<unknown, [...KeyParams, string]>(
      `UPDATE secret_requests SET status = 'used' WHERE status = 'approved' AND id = (
         SELECT id FROM secret_requests WHERE ${KEY_WHERE} AND status = 'approved' AND expires_at > ?
         ORDER BY decided_at LIMIT 1)`,
    )
    .run(...keyParams(key), now).changes > 0;

export const consumeApprovedRequests = <T>(keys: SecretRequestKey[], now: string, read: () => Result<T>): Result<T> => {
  const consumed = attemptSync(
    db.transaction((): Result<T> => {
      const values = read();
      if (values.error) return values;
      for (const key of keys) if (!consumeApprovedRow(key, now)) throw new Error(SECRET_APPROVAL_GONE_MESSAGE);
      return values;
    }),
    "STORAGE_FAILED",
  );
  return consumed.error ? consumed : consumed.data;
};

export const wasDeniedSince = (key: SecretRequestKey, since: string): Result<boolean> =>
  attemptSync(
    () =>
      db
        .query<unknown, [...KeyParams, string]>(
          `SELECT 1 FROM secret_requests WHERE ${KEY_WHERE} AND status = 'denied' AND decided_at > ?`,
        )
        .get(...keyParams(key), since) !== null,
    "STORAGE_FAILED",
  );

export const findOrCreatePendingRequest = (
  key: SecretRequestKey,
  { now, expiresAt, pruneBefore }: { now: string; expiresAt: string; pruneBefore: string },
): Result<{ id: string; created: boolean }> =>
  attemptSync(
    db.transaction(() => {
      const pending = db
        .query<{ id: string }, [...KeyParams, string]>(
          `SELECT id FROM secret_requests WHERE ${KEY_WHERE} AND status = 'pending' AND expires_at > ?
           ORDER BY created_at LIMIT 1`,
        )
        .get(...keyParams(key), now);
      if (pending) return { id: pending.id, created: false };
      db.query("DELETE FROM secret_requests WHERE owner_id = ? AND expires_at < ?").run(key.ownerId, pruneBefore);
      const id = crypto.randomUUID();
      db.query(
        `INSERT INTO secret_requests
           (organization_id, secret_id, api_key_id, owner_id, id, status, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
      ).run(...keyParams(key), id, now, expiresAt);
      return { id, created: true };
    }),
    "STORAGE_FAILED",
  );

export const listPendingRequests = (ownerId: string, now: string): Result<SecretRequestView[]> =>
  attemptSync(
    () =>
      db
        .query<SecretRequestView, [string, string, number]>(
          `${SECRET_REQUEST_SELECT} WHERE r.owner_id = ? AND r.status = 'pending' AND r.expires_at > ?
           ORDER BY r.created_at, r.id LIMIT ?`,
        )
        .all(ownerId, now, SECRET_REQUEST_LIST_LIMIT),
    "STORAGE_FAILED",
  );

export const findRequestView = (ownerId: string, id: string): Result<SecretRequestView | null> =>
  attemptSync(
    () =>
      db
        .query<SecretRequestView, [string, string]>(`${SECRET_REQUEST_SELECT} WHERE r.owner_id = ? AND r.id = ?`)
        .get(ownerId, id),
    "STORAGE_FAILED",
  );

export const decideRequestRow = (
  ownerId: string,
  id: string,
  decision: { status: "approved" | "denied"; approval: SecretApproval; now: string; expiresAt: string },
): Result<boolean> =>
  attemptSync(
    () =>
      db
        .query(
          `UPDATE secret_requests SET status = ?, decided_at = ?, expires_at = ?
           WHERE owner_id = ? AND id = ? AND status = 'pending' AND expires_at > ?
             AND EXISTS (SELECT 1 FROM user_secrets s WHERE s.organization_id = secret_requests.organization_id
               AND s.id = secret_requests.secret_id AND s.approval = ?)`,
        )
        .run(decision.status, decision.now, decision.expiresAt, ownerId, id, decision.now, decision.approval).changes >
      0,
    "STORAGE_FAILED",
  );
