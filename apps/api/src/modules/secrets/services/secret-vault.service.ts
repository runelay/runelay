import {
  type CreateSecretVaultInput,
  fail,
  ok,
  type Result,
  type SecretVaultAccessView,
  type SecretVaultsView,
  type SecretVaultView,
  type UpdateSecretVaultInput,
} from "@runelay/shared";
import { can, ensurePermission } from "@/modules/organizations/services/permission.service";
import { ensureAssignableRoles } from "@/modules/organizations/services/role-access.service";
import { requireUnlock } from "@/modules/protection/services/unlock.service";
import type { SessionCaller } from "@/modules/protection/types/protection.types";
import { SECRET_EDIT_FORBIDDEN_MESSAGE } from "@/modules/secrets/constants/secret.constants";
import {
  SECRET_VAULT_MANAGE_MESSAGE,
  SECRET_VAULT_NOT_EMPTY_MESSAGE,
  SECRET_VAULT_OWN_ROLE_MESSAGE,
  SECRET_VAULT_ROLES_MESSAGE,
  SECRET_VAULT_VIEWER_MESSAGE,
  secretVaultTakenMessage,
} from "@/modules/secrets/constants/secret-vault.constants";
import {
  countPersonalSecrets,
  deleteEmptyVault,
  findVaultRow,
  insertVault,
  listVaultRows,
  updateVaultRow,
  vaultNameTaken,
} from "@/modules/secrets/repositories/secret-vault.repository";
import { dropUnreadableSecretRequests } from "@/modules/secrets/services/secret-request-cleanup.service";
import type { SecretVaultRow } from "@/modules/secrets/types/secret-vault.types";

const ACCESS_MESSAGES = { roles: SECRET_VAULT_ROLES_MESSAGE, ownRole: SECRET_VAULT_OWN_ROLE_MESSAGE };

const toView = ({ access, ...row }: SecretVaultRow, managesRoles: boolean): SecretVaultView => {
  const canManage = managesRoles && row.level === "edit";
  return { ...row, canManage, access: canManage ? (JSON.parse(access) as SecretVaultAccessView[]) : null };
};

export const requireVault = (organizationId: string, viewerId: string, id: string): Result<SecretVaultRow> => {
  const vault = findVaultRow(organizationId, viewerId, id);
  if (vault.error) return vault;
  return vault.data ? ok(vault.data) : fail("SECRET_VAULT_NOT_FOUND");
};

export const requireEditableVault = (organizationId: string, viewerId: string, id: string): Result<SecretVaultRow> => {
  const vault = requireVault(organizationId, viewerId, id);
  if (vault.error) return vault;
  return vault.data.level === "edit" ? vault : fail("FORBIDDEN", SECRET_EDIT_FORBIDDEN_MESSAGE);
};

const requireManageableVault = (organizationId: string, viewerId: string, id: string): Result<SecretVaultRow> => {
  const vault = requireVault(organizationId, viewerId, id);
  if (vault.error) return vault;
  const allowed = ensurePermission(organizationId, viewerId, "roles.manage", SECRET_VAULT_MANAGE_MESSAGE);
  if (allowed.error) return allowed;
  return vault.data.level === "edit" ? vault : fail("FORBIDDEN", SECRET_VAULT_MANAGE_MESSAGE);
};

const viewOf = (organizationId: string, viewerId: string, id: string): Result<SecretVaultView> => {
  const vault = requireVault(organizationId, viewerId, id);
  if (vault.error) return vault;
  const managesRoles = can(organizationId, viewerId, "roles.manage");
  return managesRoles.error ? managesRoles : ok(toView(vault.data, managesRoles.data));
};

const ensureNameFree = (organizationId: string, name: string, exceptId?: string): Result<null> => {
  const taken = vaultNameTaken(organizationId, name, exceptId);
  if (taken.error) return taken;
  return taken.data ? fail("ALREADY_EXISTS", secretVaultTakenMessage(name)) : ok(null);
};

const ensureAccess = (organizationId: string, viewerId: string, access: SecretVaultAccessView[]): Result<null> => {
  const editors = access.filter(({ level }) => level === "edit").map(({ roleId }) => roleId);
  if (editors.includes("viewer")) return fail("INVALID_INPUT", SECRET_VAULT_VIEWER_MESSAGE);
  const roleIds = access.map(({ roleId }) => roleId);
  return ensureAssignableRoles(organizationId, viewerId, roleIds, editors, ACCESS_MESSAGES);
};

const raisesAccess = (current: SecretVaultAccessView[], next: SecretVaultAccessView[]) => {
  const levels = new Map(current.map(({ roleId, level }) => [roleId, level]));
  return next.some(({ roleId, level }) => levels.get(roleId) !== level && levels.get(roleId) !== "edit");
};

export const listSecretVaults = (organizationId: string, viewerId: string): Result<SecretVaultsView> => {
  const personal = countPersonalSecrets(organizationId, viewerId);
  if (personal.error) return personal;
  const vaults = listVaultRows(organizationId, viewerId);
  if (vaults.error) return vaults;
  const managesRoles = can(organizationId, viewerId, "roles.manage");
  if (managesRoles.error) return managesRoles;
  return ok({ personalCount: personal.data, vaults: vaults.data.map((vault) => toView(vault, managesRoles.data)) });
};

export const createSecretVault = (
  organizationId: string,
  caller: SessionCaller,
  input: CreateSecretVaultInput,
): Result<SecretVaultView> => {
  const viewerId = caller.userId;
  const allowed = ensurePermission(organizationId, viewerId, "roles.manage", SECRET_VAULT_MANAGE_MESSAGE);
  if (allowed.error) return allowed;
  const access = ensureAccess(organizationId, viewerId, input.access);
  if (access.error) return access;
  const free = ensureNameFree(organizationId, input.name);
  if (free.error) return free;
  const unlocked = input.access.length > 0 ? requireUnlock(caller) : ok(null);
  if (unlocked.error) return unlocked;
  const id = crypto.randomUUID();
  const inserted = insertVault(organizationId, { ...input, id, createdBy: viewerId });
  return inserted.error ? inserted : viewOf(organizationId, viewerId, id);
};

export const updateSecretVault = (
  organizationId: string,
  caller: SessionCaller,
  id: string,
  input: UpdateSecretVaultInput,
): Result<SecretVaultView> => {
  const viewerId = caller.userId;
  const manageable = requireManageableVault(organizationId, viewerId, id);
  if (manageable.error) return manageable;
  if (input.access) {
    const access = ensureAccess(organizationId, viewerId, input.access);
    if (access.error) return access;
  }
  if (input.name !== undefined) {
    const free = ensureNameFree(organizationId, input.name, id);
    if (free.error) return free;
  }
  const current = JSON.parse(manageable.data.access) as SecretVaultAccessView[];
  const unlocked = input.access && raisesAccess(current, input.access) ? requireUnlock(caller) : ok(null);
  if (unlocked.error) return unlocked;
  const updated = updateVaultRow(organizationId, id, input);
  if (updated.error) return updated;
  const dropped = input.access ? dropUnreadableSecretRequests(organizationId) : ok(null);
  return dropped.error ? dropped : viewOf(organizationId, viewerId, id);
};

export const deleteSecretVault = (organizationId: string, viewerId: string, id: string): Result<null> => {
  const manageable = requireManageableVault(organizationId, viewerId, id);
  if (manageable.error) return manageable;
  const deleted = deleteEmptyVault(organizationId, id);
  if (deleted.error) return deleted;
  return deleted.data ? ok(null) : fail("CONFLICT", SECRET_VAULT_NOT_EMPTY_MESSAGE);
};
