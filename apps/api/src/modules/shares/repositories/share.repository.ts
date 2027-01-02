import {
  attemptSync,
  fail,
  ok,
  type Result,
  SHARE_ACTIVE_MAX,
  SHARE_PERSON_ACTIVE_MAX,
  SHARE_PERSON_SIZE_MAX,
  type ShareView,
} from "@runelay/shared";
import { db } from "@/db/connection";
import { transact } from "@/db/transact";
import {
  SHARE_LIST_LIMIT,
  SHARE_PERSON_LIMIT_MESSAGE,
  SHARE_TAKEN_MESSAGE,
  SHARE_USED_KEPT_MS,
} from "@/modules/shares/constants/share.constants";
import type { NewShareRow, OpenableShareRow, ShareScope, ShareViewRow } from "@/modules/shares/types/share.types";
import { SHARE_KEPT } from "@/modules/shares/utils/share-access";

const clock = () => {
  const now = Date.now();
  return { now: new Date(now).toISOString(), usedSince: new Date(now - SHARE_USED_KEPT_MS).toISOString() };
};

type Clock = ReturnType<typeof clock>;

const EXPIRING = "expires_at IS NOT NULL AND NOT (opened_at IS NOT NULL AND one_time)";
const USED = "opened_at IS NOT NULL AND one_time";

export const nextShareDeadline = () => {
  const row = db
    .query<{ expires: string | null; used: string | null }, []>(
      `SELECT (SELECT MIN(expires_at) FROM item_shares WHERE ${EXPIRING}) AS expires,
              (SELECT MIN(opened_at) FROM item_shares WHERE ${USED}) AS used`,
    )
    .get();
  return Math.min(
    row?.expires ? Date.parse(row.expires) : Infinity,
    row?.used ? Date.parse(row.used) + SHARE_USED_KEPT_MS : Infinity,
  );
};

export const deleteExpiredShares = () =>
  db
    .query<null, Clock>(
      `DELETE FROM item_shares WHERE (${EXPIRING} AND expires_at <= $now) OR (${USED} AND opened_at <= $usedSince)`,
    )
    .run(clock());

export const deleteDeadShares = (organizationId: string | null) =>
  db
    .query<null, Clock & { organizationId: string | null }>(
      `DELETE FROM item_shares
       WHERE ($organizationId IS NULL OR organization_id = $organizationId) AND NOT ${SHARE_KEPT}`,
    )
    .run({ ...clock(), organizationId });

export const insertShare = (organizationId: string, share: NewShareRow): Result<null> =>
  transact(() => {
    deleteDeadShares(organizationId);
    const active = db
      .query<{ ofItem: number; ofPerson: number; size: number }, [string, string, string, string]>(
        `SELECT COALESCE(SUM(kind = ?2 AND item_id = ?3), 0) AS ofItem, COALESCE(SUM(creator_id = ?4), 0) AS ofPerson,
           COALESCE(SUM(CASE WHEN creator_id = ?4 THEN size END), 0) AS size
         FROM item_shares WHERE organization_id = ?1 AND NOT (one_time AND opened_at IS NOT NULL)`,
      )
      .get(organizationId, share.kind, share.itemId, share.creatorId) ?? { ofItem: 0, ofPerson: 0, size: 0 };
    if (active.ofItem >= SHARE_ACTIVE_MAX) return fail("SHARE_LIMIT_REACHED");
    if (active.ofPerson >= SHARE_PERSON_ACTIVE_MAX || active.size + share.ciphertext.length > SHARE_PERSON_SIZE_MAX)
      return fail("SHARE_LIMIT_REACHED", SHARE_PERSON_LIMIT_MESSAGE);
    const inserted = db
      .query(
        `INSERT INTO item_shares (organization_id, id, kind, item_id, creator_id, access_hash, nonce, one_time, size,
           created_at, expires_at, content_hash, ciphertext)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
      )
      .run(
        organizationId,
        share.id,
        share.kind,
        share.itemId,
        share.creatorId,
        share.accessHash,
        share.nonce,
        share.oneTime ? 1 : 0,
        share.ciphertext.length,
        share.createdAt,
        share.expiresAt,
        share.contentHash,
        share.ciphertext,
      );
    return inserted.changes ? ok(null) : fail("ALREADY_EXISTS", SHARE_TAKEN_MESSAGE);
  });

const IN_SCOPE = `organization_id = $organizationId AND kind = $kind AND item_id = $itemId
  AND ($seesAll OR creator_id = $viewerId)`;

export const listShareViews = (scope: ShareScope, contentHash: string | null): Result<ShareView[]> =>
  attemptSync(
    () =>
      db
        .query<ShareViewRow, Clock & ShareScope & { contentHash: string | null }>(
          `SELECT id, creator_id AS creatorId, (SELECT name FROM "user" u WHERE u.id = creator_id) AS creatorName,
             one_time AS oneTime, CASE WHEN ciphertext IS NULL THEN 'used' ELSE 'active' END AS status,
             (outdated OR content_hash IS NOT $contentHash) AS outdated, created_at AS createdAt, expires_at AS expiresAt, opened_at AS openedAt
           FROM item_shares WHERE ${IN_SCOPE} AND ${SHARE_KEPT}
           ORDER BY ciphertext IS NULL, created_at DESC, id LIMIT ${SHARE_LIST_LIMIT}`,
        )
        .all({ ...clock(), ...scope, contentHash })
        .map((row) => ({ ...row, oneTime: row.oneTime === 1, outdated: row.outdated === 1 })),
    "STORAGE_FAILED",
  );

export const deleteActiveShare = (scope: ShareScope, id: string): Result<{ creatorId: string } | null> =>
  attemptSync(
    () =>
      db
        .query<{ creatorId: string }, Clock & ShareScope & { id: string }>(
          `DELETE FROM item_shares WHERE id = $id AND ${IN_SCOPE} AND ciphertext IS NOT NULL AND ${SHARE_KEPT}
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
              `SELECT organization_id AS organizationId, kind, item_id AS itemId, creator_id AS creatorId,
                 COALESCE((SELECT name FROM user_secrets i WHERE kind = 'secret'
                   AND i.organization_id = item_shares.organization_id AND i.id = item_id), item_id) AS itemName,
                 access_hash AS accessHash, ciphertext, nonce, one_time AS oneTime, expires_at AS expiresAt
               FROM item_shares WHERE id = $id AND ciphertext IS NOT NULL AND ${SHARE_KEPT}`,
            )
            .get({ ...at, id });
          if (!matches(row?.accessHash ?? null) || !row) return null;
          if (row.oneTime && !confirm) return row;
          const change = row.oneTime ? "opened_at = ?, ciphertext = NULL" : "opened_at = ?";
          db.query(`UPDATE item_shares SET ${change} WHERE id = ?`).run(at.now, id);
          return row;
        })
        .immediate(),
    "STORAGE_FAILED",
  );

export const areShareLinksOn = (organizationId: string): Result<boolean> =>
  attemptSync(
    () =>
      db
        .query<{ shareLinks: 0 | 1 }, [string]>(
          "SELECT share_links AS shareLinks FROM organization_share_settings WHERE organization_id = ?",
        )
        .get(organizationId)?.shareLinks !== 0,
    "STORAGE_FAILED",
  );

export const saveShareLinks = (organizationId: string, shareLinks: boolean): Result<null> =>
  transact(() => {
    db.query("INSERT OR REPLACE INTO organization_share_settings (organization_id, share_links) VALUES (?, ?)").run(
      organizationId,
      shareLinks ? 1 : 0,
    );
    deleteDeadShares(organizationId);
    return ok(null);
  });
