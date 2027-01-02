import {
  attemptSync,
  type CliAuthRequestView,
  type CliAuthStatus,
  type CliStatusView,
  fail,
  ok,
  type Result,
} from "@runelay/shared";
import { db } from "@/db/connection";
import type { ConsumedCliAuthRow, NewCliAuthRequest } from "@/modules/cli/types/cli-auth.types";
import { memoryVisibleTo, skillVisibleTo } from "@/modules/memory-folders/utils/folder-access";
import { SQL_NOW } from "@/shared/constants/sql.constants";
import { visibleTo } from "@/shared/utils/visibility";

export const insertCliAuthRequest = ({
  code,
  pollTokenHash,
  device,
  expiresAt,
  ip,
  userAgent,
}: NewCliAuthRequest): Result<boolean> =>
  attemptSync(
    () =>
      db.transaction(() => {
        db.query(`DELETE FROM cli_auth_requests WHERE expires_at < ${SQL_NOW}`).run();
        return (
          db
            .query(
              `INSERT OR IGNORE INTO cli_auth_requests (code, poll_token_hash, device, expires_at, ip, user_agent)
               VALUES (?, ?, ?, ?, ?, ?)`,
            )
            .run(code, pollTokenHash, device, expiresAt, ip, userAgent).changes > 0
        );
      })(),
    "STORAGE_FAILED",
  );

export const findPendingCliAuth = (code: string): Result<CliAuthRequestView> => {
  const row = attemptSync(
    () =>
      db
        .query<CliAuthRequestView, [string]>(
          `SELECT code, device, expires_at AS expiresAt, ip, user_agent AS userAgent, created_at AS createdAt
           FROM cli_auth_requests
           WHERE code = ? AND status = 'pending' AND expires_at > ${SQL_NOW}`,
        )
        .get(code),
    "STORAGE_FAILED",
  );
  if (row.error) return row;
  return row.data ? ok(row.data) : fail("CLI_AUTH_NOT_FOUND");
};

export const markCliAuthApproved = (
  code: string,
  organizationId: string,
  apiKeyId: string,
  sealedKey: string,
): Result<boolean> =>
  attemptSync(
    () =>
      db
        .query(
          `UPDATE cli_auth_requests SET status = 'approved', organization_id = ?, api_key_id = ?, api_key = ?
           WHERE code = ? AND status = 'pending' AND expires_at > ${SQL_NOW}`,
        )
        .run(organizationId, apiKeyId, sealedKey, code).changes > 0,
    "STORAGE_FAILED",
  );

export const findCliAuthStatus = (pollTokenHash: string): Result<CliAuthStatus> => {
  const row = attemptSync(
    () =>
      db
        .query<{ status: CliAuthStatus }, [string]>(
          `SELECT CASE WHEN status IN ('pending', 'approved') AND expires_at > ${SQL_NOW} THEN status
             ELSE 'expired' END AS status
           FROM cli_auth_requests WHERE poll_token_hash = ?`,
        )
        .get(pollTokenHash),
    "STORAGE_FAILED",
  );
  if (row.error) return row;
  return ok(row.data?.status ?? "expired");
};

export const consumeApprovedCliAuth = (
  pollTokenHash: string,
  replacesUntil: string,
): Result<ConsumedCliAuthRow | null> =>
  attemptSync(
    () =>
      db
        .transaction(() => {
          const row = db
            .query<ConsumedCliAuthRow, [string]>(
              `SELECT r.api_key AS sealedKey, r.code, r.organization_id AS organizationId, o.name AS organizationName
             FROM cli_auth_requests r JOIN organization o ON o.id = r.organization_id
             WHERE r.poll_token_hash = ? AND r.status = 'approved' AND r.api_key IS NOT NULL
               AND r.expires_at > ${SQL_NOW}`,
            )
            .get(pollTokenHash);
          if (!row) return null;
          db.query(
            `UPDATE cli_auth_requests SET status = 'consumed', api_key = NULL, expires_at = ?
             WHERE poll_token_hash = ? AND status = 'approved'`,
          ).run(replacesUntil, pollTokenHash);
          return row;
        })
        .immediate(),
    "STORAGE_FAILED",
  );

export const findReplacingCliKey = (organizationId: string, apiKeyId: string): Result<string | null> => {
  const row = attemptSync(
    () =>
      db
        .query<{ id: string }, [string, string]>(
          `SELECT next.id FROM apikey old
           JOIN api_key_owners old_owner ON old_owner.key_id = old.id
           JOIN apikey next ON next.referenceId = old.referenceId AND next.name = old.name
             AND next.createdAt > old.createdAt
           JOIN api_key_owners next_owner ON next_owner.key_id = next.id AND next_owner.user_id = old_owner.user_id
           JOIN cli_auth_requests r ON r.api_key_id = next.id AND r.organization_id = next.referenceId
           WHERE old.referenceId = ? AND old.id = ? AND r.status = 'consumed' AND r.expires_at > ${SQL_NOW}
           ORDER BY next.createdAt DESC LIMIT 1`,
        )
        .get(organizationId, apiKeyId),
    "STORAGE_FAILED",
  );
  return row.error ? row : ok(row.data?.id ?? null);
};

export const findCliStatus = (organizationId: string, viewerId: string | null = null): Result<CliStatusView> => {
  const row = attemptSync(
    () =>
      db
        .query<CliStatusView, (string | null)[]>(
          `SELECT o.id AS organizationId, o.name AS organizationName,
             (SELECT COUNT(*) FROM sources WHERE organization_id = ? AND ${visibleTo("sources")}) AS sources,
             (SELECT COUNT(*) FROM memories WHERE organization_id = ? AND ${memoryVisibleTo("memories")}) AS memories,
             (SELECT COUNT(*) FROM skills WHERE organization_id = ? AND ${skillVisibleTo("skills")}) AS skills
           FROM organization o WHERE o.id = ?`,
        )
        .get(organizationId, viewerId, organizationId, viewerId, organizationId, viewerId, organizationId),
    "STORAGE_FAILED",
  );
  if (row.error) return row;
  return row.data ? ok(row.data) : fail("FORBIDDEN");
};
