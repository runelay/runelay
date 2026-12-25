import { attemptSync, fail, ok, type Result, type SecretShareView, SHARE_ACTIVE_MAX } from "@runelay/shared";
import { db } from "@/db/connection";
import { transact } from "@/db/transact";
import {
  SHARE_KEPT,
  SHARE_LIST_LIMIT,
  SHARE_TAKEN_MESSAGE,
  SHARE_USED_KEPT_MS,
} from "@/modules/secrets/constants/secret-share.constants";
import type {
  NewShareRow,
  OpenableShareRow,
  ShareScope,
  ShareViewRow,
} from "@/modules/secrets/types/secret-share.types";

const clock = () => {
  const now = Date.now();
  return { now: new Date(now).toISOString(), usedSince: new Date(now - SHARE_USED_KEPT_MS).toISOString() };
};

type Clock = ReturnType<typeof clock>;

export const deleteDeadShares = (organizationId: string | null) =>
  db
    .query<null, Clock & { organizationId: string | null }>(
      `DELETE FROM secret_shares
       WHERE ($organizationId IS NULL OR organization_id = $organizationId) AND NOT ${SHARE_KEPT}`,
    )
    .run({ ...clock(), organizationId });

export const insertShare = (organizationId: string, share: NewShareRow): Result<null> =>
  transact(() => {
    deleteDeadShares(organizationId);
    const active = db
      .query<{ total: number }, [string, string]>(
        `SELECT COUNT(*) AS total FROM secret_shares
         WHERE organization_id = ? AND secret_id = ? AND ciphertext IS NOT NULL`,
      )
      .get(organizationId, share.secretId);
    if ((active?.total ?? 0) >= SHARE_ACTIVE_MAX) return fail("SHARE_LIMIT_REACHED");
    const inserted = db
      .query(
        `INSERT INTO secret_shares (organization_id, id, secret_id, creator_id, access_hash, ciphertext, nonce,
           one_time, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
      )
      .run(
        organizationId,
        share.id,
        share.secretId,
        share.creatorId,
        share.accessHash,
        share.ciphertext,
        share.nonce,
        share.oneTime ? 1 : 0,
        share.createdAt,
        share.expiresAt,
      );
    return inserted.changes ? ok(null) : fail("ALREADY_EXISTS", SHARE_TAKEN_MESSAGE);
  });

const IN_SCOPE = `organization_id = $organizationId AND secret_id = $secretId
  AND ($seesAll OR creator_id = $viewerId)`;

export const listShareViews = (scope: ShareScope): Result<SecretShareView[]> =>
  attemptSync(
    () =>
      db
        .query<ShareViewRow, Clock & ShareScope>(
          `SELECT id, creator_id AS creatorId, (SELECT name FROM "user" u WHERE u.id = creator_id) AS creatorName,
             one_time AS oneTime, CASE WHEN ciphertext IS NULL THEN 'used' ELSE 'active' END AS status, outdated,
             created_at AS createdAt, expires_at AS expiresAt, opened_at AS openedAt
           FROM secret_shares WHERE ${IN_SCOPE} AND ${SHARE_KEPT}
           ORDER BY ciphertext IS NULL, created_at DESC, id LIMIT ${SHARE_LIST_LIMIT}`,
        )
        .all({ ...clock(), ...scope })
        .map((row) => ({ ...row, oneTime: row.oneTime === 1, outdated: row.outdated === 1 })),
    "STORAGE_FAILED",
  );

export const deleteActiveShare = (scope: ShareScope, id: string): Result<{ creatorId: string } | null> =>
  attemptSync(
    () =>
      db
        .query<{ creatorId: string }, Clock & ShareScope & { id: string }>(
          `DELETE FROM secret_shares WHERE id = $id AND ${IN_SCOPE} AND ciphertext IS NOT NULL AND ${SHARE_KEPT}
           RETURNING creator_id AS creatorId`,
        )
        .get({ ...clock(), ...scope, id }),
    "STORAGE_FAILED",
  );

export const takeShare = (
  id: string,
  matches: (accessHash: string | null) => boolean,
  confirm: boolean,
): Result<OpenableShareRow | null> =>
  attemptSync(
    () =>
      db
        .transaction(() => {
          const at = clock();
          const row = db
            .query<OpenableShareRow, Clock & { id: string }>(
              `SELECT organization_id AS organizationId, secret_id AS secretId, creator_id AS creatorId,
                 (SELECT name FROM user_secrets i WHERE i.organization_id = secret_shares.organization_id
                    AND i.id = secret_shares.secret_id) AS secretName,
                 access_hash AS accessHash, ciphertext, nonce, one_time AS oneTime, expires_at AS expiresAt
               FROM secret_shares WHERE id = $id AND ciphertext IS NOT NULL AND ${SHARE_KEPT}`,
            )
            .get({ ...at, id });
          if (!matches(row?.accessHash ?? null) || !row) return null;
          if (row.oneTime && !confirm) return row;
          db.query(
            "UPDATE secret_shares SET opened_at = ?, ciphertext = CASE WHEN one_time THEN NULL ELSE ciphertext END WHERE id = ?",
          ).run(at.now, id);
          return row;
        })
        .immediate(),
    "STORAGE_FAILED",
  );

export const areSecretLinksOn = (organizationId: string): Result<boolean> =>
  attemptSync(
    () =>
      db
        .query<{ secretLinks: 0 | 1 }, [string]>(
          "SELECT secret_links AS secretLinks FROM organization_share_settings WHERE organization_id = ?",
        )
        .get(organizationId)?.secretLinks !== 0,
    "STORAGE_FAILED",
  );

export const saveSecretLinks = (organizationId: string, secretLinks: boolean): Result<null> =>
  transact(() => {
    db.query("INSERT OR REPLACE INTO organization_share_settings (organization_id, secret_links) VALUES (?, ?)").run(
      organizationId,
      secretLinks ? 1 : 0,
    );
    deleteDeadShares(organizationId);
    return ok(null);
  });
