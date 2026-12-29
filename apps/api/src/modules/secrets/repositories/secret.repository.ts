import {
  attemptSync,
  type GrantedSecretView,
  type ListSecretsQuery,
  ok,
  type Page,
  PERSONAL_VAULT,
  type Result,
  type SecretView,
} from "@runelay/shared";
import { db } from "@/db/connection";
import { SECRET_VIEW_SELECT, SECRET_VISIBLE } from "@/modules/secrets/constants/secret.constants";
import { deleteSecretRequests, dropLiveRequests } from "@/modules/secrets/repositories/secret-request.repository";
import type {
  GrantedSecretRow,
  NewSecretRow,
  SecretGrant,
  SecretGrantRow,
  SecretRowPatch,
  SecretViewRow,
} from "@/modules/secrets/types/secret.types";
import { readableBy } from "@/modules/secrets/utils/secret-access";
import { deleteDeadShares } from "@/modules/shares/repositories/share.repository";
import { SQL_NOW } from "@/shared/constants/sql.constants";
import { likePattern } from "@/shared/utils/like-pattern";

const parseNames = (names: string | null) => (names === null ? null : (JSON.parse(names) as string[]));

const toView = ({ apiKeyIds, fieldNames, ...row }: SecretViewRow): SecretView => ({
  ...row,
  fieldNames: parseNames(fieldNames),
  apiKeyIds: JSON.parse(apiKeyIds) as string[],
});

const insertGrants = (organizationId: string, secretId: string, apiKeyIds: string[]) => {
  const insert = db.query("INSERT INTO user_secret_grants (organization_id, secret_id, api_key_id) VALUES (?, ?, ?)");
  for (const apiKeyId of new Set(apiKeyIds)) insert.run(organizationId, secretId, apiKeyId);
};

const replaceOwnGrants = (organizationId: string, viewerId: string, secretId: string, apiKeyIds: string[]) => {
  db.query(
    `DELETE FROM user_secret_grants WHERE organization_id = ? AND secret_id = ?
       AND api_key_id IN (SELECT key_id FROM api_key_owners WHERE user_id = ?)`,
  ).run(organizationId, secretId, viewerId);
  insertGrants(organizationId, secretId, apiKeyIds);
};

const deleteUnreadableGrants = (organizationId: string, secretId: string) =>
  db
    .query(
      `DELETE FROM user_secret_grants WHERE organization_id = ? AND secret_id = ? AND NOT EXISTS (
         SELECT 1 FROM api_key_owners o
         JOIN user_secrets s ON s.organization_id = user_secret_grants.organization_id
           AND s.id = user_secret_grants.secret_id
         WHERE o.key_id = user_secret_grants.api_key_id AND ${readableBy("s", "o.user_id")})`,
    )
    .run(organizationId, secretId);

const LIST_FILTER = `WHERE ${SECRET_VISIBLE}
  AND (?3 IS NULL OR (?3 = '${PERSONAL_VAULT}' AND s.vault_id IS NULL) OR s.vault_id = ?3)
  AND (?4 IS NULL OR s.type = ?4)
  AND (?5 IS NULL OR s.name LIKE ?5 ESCAPE '\\'
    OR s.site LIKE ?5 ESCAPE '\\'
    OR EXISTS (SELECT 1 FROM json_each(s.field_names) WHERE value LIKE ?5 ESCAPE '\\'))`;

export const listSecretViews = (
  organizationId: string,
  viewerId: string,
  { vault, type, q, cursor, limit }: ListSecretsQuery,
): Result<Page<SecretView>> => {
  type Filter = [string, string, string | null, string | null, string | null];
  const filter: Filter = [organizationId, viewerId, vault ?? null, type ?? null, q ? likePattern(q) : null];
  const page = attemptSync(
    () => ({
      total:
        db
          .query<{ total: number }, Filter>(`SELECT COUNT(*) AS total FROM user_secrets s ${LIST_FILTER}`)
          .get(...filter)?.total ?? 0,
      rows: db
        .query<SecretViewRow, [...Filter, number, number]>(
          `${SECRET_VIEW_SELECT} ${LIST_FILTER}
           ORDER BY s.vault_id IS NOT NULL, v.name COLLATE NOCASE, s.vault_id, s.name, s.id LIMIT ?6 OFFSET ?7`,
        )
        .all(...filter, limit, cursor),
    }),
    "STORAGE_FAILED",
  );
  if (page.error) return page;
  const { total, rows } = page.data;
  const next = cursor + rows.length;
  return ok({ items: rows.map(toView), total, nextCursor: rows.length > 0 && next < total ? next : null });
};

export const findSecretView = (organizationId: string, viewerId: string, id: string): Result<SecretView | null> => {
  const row = attemptSync(
    () =>
      db
        .query<SecretViewRow, [string, string, string]>(`${SECRET_VIEW_SELECT} WHERE ${SECRET_VISIBLE} AND s.id = ?3`)
        .get(organizationId, viewerId, id),
    "STORAGE_FAILED",
  );
  if (row.error) return row;
  return ok(row.data ? toView(row.data) : null);
};

export const findSealedSecret = (organizationId: string, id: string): Result<string | null> =>
  attemptSync(
    () =>
      db
        .query<{ sealed: string }, [string, string]>(
          "SELECT sealed FROM user_secrets WHERE organization_id = ? AND id = ?",
        )
        .get(organizationId, id)?.sealed ?? null,
    "STORAGE_FAILED",
  );

export const secretNameTaken = (
  organizationId: string,
  {
    ownerId,
    vaultId,
    name,
    exceptId = "",
  }: { ownerId: string; vaultId: string | null; name: string; exceptId?: string },
): Result<boolean> =>
  attemptSync(
    () =>
      db
        .query(
          `SELECT 1 FROM user_secrets WHERE organization_id = ?1 AND name = ?2 AND id != ?3
             AND CASE WHEN ?4 IS NULL THEN vault_id IS NULL AND owner_id = ?5 ELSE vault_id = ?4 END`,
        )
        .get(organizationId, name, exceptId, vaultId, ownerId) !== null,
    "STORAGE_FAILED",
  );

export const isSecretGranted = (organizationId: string, id: string): Result<boolean> =>
  attemptSync(
    () =>
      db
        .query("SELECT 1 FROM user_secret_grants WHERE organization_id = ? AND secret_id = ? LIMIT 1")
        .get(organizationId, id) !== null,
    "STORAGE_FAILED",
  );

export const countOrganizationKeys = (organizationId: string, apiKeyIds: string[]): Result<number> =>
  attemptSync(
    () =>
      db
        .query<{ total: number }, [string, string]>(
          "SELECT COUNT(*) AS total FROM apikey WHERE referenceId = ? AND id IN (SELECT value FROM json_each(?))",
        )
        .get(organizationId, JSON.stringify([...new Set(apiKeyIds)]))?.total ?? 0,
    "STORAGE_FAILED",
  );

export const insertSecret = (
  organizationId: string,
  { id, name, type, sealed, fieldNames, site, vaultId, ownerId, apiKeyIds, approval, receivedFrom }: NewSecretRow,
): Result<null> =>
  attemptSync(
    db.transaction(() => {
      db.query(
        `INSERT INTO user_secrets (organization_id, id, name, type, sealed, field_names, site, vault_id, owner_id,
           approval, received_from)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        organizationId,
        id,
        name,
        type,
        sealed,
        fieldNames && JSON.stringify(fieldNames),
        site,
        vaultId,
        ownerId,
        approval,
        receivedFrom ?? null,
      );
      insertGrants(organizationId, id, apiKeyIds);
      return null;
    }),
    "STORAGE_FAILED",
  );

export const updateSecretRow = (
  organizationId: string,
  viewerId: string,
  id: string,
  { name, sealed, contentChanged, fieldNames, site, approval, apiKeyIds, move, touch, drop }: SecretRowPatch,
): Result<string[]> =>
  attemptSync(
    db.transaction(() => {
      if (touch)
        db.query(
          `UPDATE user_secrets SET name = COALESCE(?, name), sealed = COALESCE(?, sealed),
             field_names = COALESCE(?, field_names), approval = COALESCE(?, approval), updated_at = ${SQL_NOW}
           WHERE organization_id = ? AND id = ?`,
        ).run(
          name ?? null,
          sealed ?? null,
          fieldNames ? JSON.stringify(fieldNames) : null,
          approval ?? null,
          organizationId,
          id,
        );
      if (site !== undefined)
        db.query("UPDATE user_secrets SET site = ? WHERE organization_id = ? AND id = ?").run(site, organizationId, id);
      if (move)
        db.query("UPDATE user_secrets SET vault_id = ?, owner_id = ? WHERE organization_id = ? AND id = ?").run(
          move.vaultId,
          move.ownerId,
          organizationId,
          id,
        );
      if (contentChanged)
        db.query(
          "UPDATE item_shares SET outdated = 1 WHERE organization_id = ? AND kind = 'secret' AND item_id = ?",
        ).run(organizationId, id);
      if (move) deleteDeadShares(organizationId);
      if (apiKeyIds) replaceOwnGrants(organizationId, viewerId, id, apiKeyIds);
      if (move) deleteUnreadableGrants(organizationId, id);
      return dropLiveRequests(organizationId, id, drop === "all" ? null : drop);
    }),
    "STORAGE_FAILED",
  );

export const deleteSecretRow = (organizationId: string, id: string): Result<string[]> =>
  attemptSync(
    db.transaction(() => {
      db.query("DELETE FROM user_secrets WHERE organization_id = ? AND id = ?").run(organizationId, id);
      db.query("DELETE FROM user_secret_grants WHERE organization_id = ? AND secret_id = ?").run(organizationId, id);
      deleteDeadShares(organizationId);
      return deleteSecretRequests(organizationId, id);
    }),
    "STORAGE_FAILED",
  );

const GRANTED_TO_KEY = `FROM user_secrets s
  JOIN user_secret_grants g ON g.organization_id = s.organization_id AND g.secret_id = s.id
  JOIN apikey k ON k.id = g.api_key_id AND k.referenceId = s.organization_id
  LEFT JOIN secret_vaults v ON v.organization_id = s.organization_id AND v.id = s.vault_id
  WHERE k.enabled IS NOT 0 AND (k.expiresAt IS NULL OR julianday(k.expiresAt) > julianday('now'))
    AND ${SECRET_VISIBLE} AND g.api_key_id = ?3`;

export const findSecretGrants = (
  organizationId: string,
  ownerId: string,
  apiKeyId: string,
  name: string | null = null,
): Result<SecretGrant[]> =>
  attemptSync(
    () =>
      db
        .query<SecretGrantRow, [string, string, string, string | null]>(
          `SELECT s.id, s.sealed, s.approval, s.field_names AS fieldNames, v.name AS vaultName
           ${GRANTED_TO_KEY} AND (?4 IS NULL OR s.name = ?4) ORDER BY s.vault_id IS NOT NULL, v.name COLLATE NOCASE`,
        )
        .all(organizationId, ownerId, apiKeyId, name)
        .map((row) => ({ ...row, fieldNames: parseNames(row.fieldNames) })),
    "STORAGE_FAILED",
  );

export const listGrantedSecretNames = (
  organizationId: string,
  ownerId: string,
  apiKeyId: string,
): Result<GrantedSecretView[]> =>
  attemptSync(
    () =>
      db
        .query<GrantedSecretRow, [string, string, string]>(
          `SELECT s.name, COALESCE(v.name, '${PERSONAL_VAULT}') AS vault, s.type, s.field_names AS fields, s.approval,
             s.updated_at AS updatedAt ${GRANTED_TO_KEY} ORDER BY s.name, s.vault_id IS NOT NULL, v.name COLLATE NOCASE`,
        )
        .all(organizationId, ownerId, apiKeyId)
        .map((row) => ({ ...row, fields: parseNames(row.fields) })),
    "STORAGE_FAILED",
  );
