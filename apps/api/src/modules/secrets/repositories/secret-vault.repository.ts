import { attemptSync, type Result, type SecretVaultAccessView } from "@runelay/shared";
import { db } from "@/db/connection";
import { SECRET_VAULT_SELECT } from "@/modules/secrets/constants/secret-vault.constants";
import type { NewSecretVaultRow, SecretVaultPatch, SecretVaultRow } from "@/modules/secrets/types/secret-vault.types";
import { SQL_NOW } from "@/shared/constants/sql.constants";

export const listVaultRows = (organizationId: string, viewerId: string): Result<SecretVaultRow[]> =>
  attemptSync(
    () =>
      db
        .query<SecretVaultRow, [string, string]>(`${SECRET_VAULT_SELECT} ORDER BY name COLLATE NOCASE, id`)
        .all(organizationId, viewerId),
    "STORAGE_FAILED",
  );

export const findVaultRow = (organizationId: string, viewerId: string, id: string): Result<SecretVaultRow | null> =>
  attemptSync(
    () =>
      db
        .query<SecretVaultRow, [string, string, string]>(`${SECRET_VAULT_SELECT} AND id = ?3`)
        .get(organizationId, viewerId, id),
    "STORAGE_FAILED",
  );

export const countPersonalSecrets = (organizationId: string, viewerId: string): Result<number> =>
  attemptSync(
    () =>
      db
        .query<{ total: number }, [string, string]>(
          "SELECT COUNT(*) AS total FROM user_secrets WHERE organization_id = ? AND owner_id = ? AND vault_id IS NULL",
        )
        .get(organizationId, viewerId)?.total ?? 0,
    "STORAGE_FAILED",
  );

export const vaultNameTaken = (organizationId: string, name: string, exceptId = ""): Result<boolean> =>
  attemptSync(
    () =>
      db
        .query<{ name: string }, [string, string]>(
          "SELECT name FROM secret_vaults WHERE organization_id = ? AND id != ?",
        )
        .all(organizationId, exceptId)
        .some((vault) => vault.name.toLowerCase() === name.toLowerCase()),
    "STORAGE_FAILED",
  );

const replaceAccess = (organizationId: string, vaultId: string, access: SecretVaultAccessView[]) => {
  db.query("DELETE FROM secret_vault_roles WHERE organization_id = ? AND vault_id = ?").run(organizationId, vaultId);
  const insert = db.query(
    "INSERT INTO secret_vault_roles (organization_id, vault_id, role_id, level) VALUES (?, ?, ?, ?)",
  );
  for (const { roleId, level } of access) insert.run(organizationId, vaultId, roleId, level);
};

export const insertVault = (
  organizationId: string,
  { id, name, color, access, createdBy }: NewSecretVaultRow,
): Result<null> =>
  attemptSync(
    db.transaction(() => {
      db.query("INSERT INTO secret_vaults (organization_id, id, name, color, created_by) VALUES (?, ?, ?, ?, ?)").run(
        organizationId,
        id,
        name,
        color,
        createdBy,
      );
      replaceAccess(organizationId, id, access);
      return null;
    }),
    "STORAGE_FAILED",
  );

export const updateVaultRow = (
  organizationId: string,
  id: string,
  { name, color, access }: SecretVaultPatch,
): Result<null> =>
  attemptSync(
    db.transaction(() => {
      db.query(
        `UPDATE secret_vaults SET name = COALESCE(?, name), color = COALESCE(?, color), updated_at = ${SQL_NOW}
         WHERE organization_id = ? AND id = ?`,
      ).run(name ?? null, color ?? null, organizationId, id);
      if (access) replaceAccess(organizationId, id, access);
      return null;
    }),
    "STORAGE_FAILED",
  );

export const deleteEmptyVault = (organizationId: string, id: string): Result<boolean> =>
  attemptSync(
    db.transaction(() => {
      const deleted = db
        .query(
          `DELETE FROM secret_vaults WHERE organization_id = ?1 AND id = ?2
             AND NOT EXISTS (SELECT 1 FROM user_secrets WHERE organization_id = ?1 AND vault_id = ?2)`,
        )
        .run(organizationId, id);
      if (!deleted.changes) return false;
      replaceAccess(organizationId, id, []);
      return true;
    }),
    "STORAGE_FAILED",
  );
