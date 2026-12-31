import {
  type CreateSecretInput,
  fail,
  type GrantedSecretView,
  type ListSecretsQuery,
  ok,
  type Page,
  PERSONAL_VAULT,
  type ReadSecretInput,
  type Result,
  type RevealedSecretView,
  type RevealSecretInput,
  SECRET_FIELDS_TOTAL_MAX,
  type SecretApproval,
  type SecretType,
  type SecretValueView,
  type SecretView,
  type UpdateSecretInput,
} from "@runelay/shared";
import { RESERVED_SOURCES } from "@/modules/activity/constants/activity.constants";
import { recordToolCall } from "@/modules/activity/repositories/activity.repository";
import { findApiKeyOwner } from "@/modules/api-keys/repositories/api-key.repository";
import { requireProtectedUnlock, requireUnlock } from "@/modules/protection/services/unlock.service";
import type { SessionCaller } from "@/modules/protection/types/protection.types";
import {
  REVEAL_SECRET_TOOL,
  SECRET_EDIT_FORBIDDEN_MESSAGE,
  SECRET_FIELDS_TOTAL_MESSAGE,
  SECRET_FIELDS_TYPE_MESSAGE,
  SECRET_FOREIGN_KEYS_MESSAGE,
  SECRET_TABLE,
  SECRET_UNKNOWN_FIELD_MESSAGE,
  SECRET_UNKNOWN_KEYS_MESSAGE,
  SECRET_VALUE_TYPE_MESSAGE,
  secretFieldWithoutValueMessage,
  secretTakenMessage,
} from "@/modules/secrets/constants/secret.constants";
import { hasLiveRequests } from "@/modules/secrets/repositories/secret-request.repository";
import {
  countOrganizationKeys,
  deleteSecretRow,
  findSealedSecret,
  findSecretGrants,
  findSecretView,
  insertSecret,
  isSecretGranted,
  listGrantedSecretNames,
  listSecretViews,
  secretNameTaken,
  updateSecretRow,
} from "@/modules/secrets/repositories/secret.repository";
import { notifySecretOwners } from "@/modules/secrets/services/secret-request-hub";
import { requireEditableVault, requireVault } from "@/modules/secrets/services/secret-vault.service";
import type { SecretFieldPair, SecretGrant, SecretRowPatch } from "@/modules/secrets/types/secret.types";
import { seal, unseal } from "@/shared/crypto";

const contextOf = (organizationId: string, id: string) => ({ table: SECRET_TABLE, row: id, organizationId });

const ensureEditableVault = (organizationId: string, viewerId: string, vaultId: string | null): Result<null> => {
  if (vaultId === null) return ok(null);
  const vault = requireEditableVault(organizationId, viewerId, vaultId);
  return vault.error ? vault : ok(null);
};

const ensureOwnKeys = (organizationId: string, ownerId: string, apiKeyIds: string[] | undefined): Result<null> => {
  if (!apiKeyIds?.length) return ok(null);
  const unique = [...new Set(apiKeyIds)];
  const found = countOrganizationKeys(organizationId, unique);
  if (found.error) return found;
  if (found.data !== unique.length) return fail("API_KEY_NOT_FOUND", SECRET_UNKNOWN_KEYS_MESSAGE);
  for (const apiKeyId of unique) {
    const keyOwner = findApiKeyOwner(apiKeyId);
    if (keyOwner.error) return keyOwner;
    if (keyOwner.data !== ownerId) return fail("INVALID_INPUT", SECRET_FOREIGN_KEYS_MESSAGE);
  }
  return ok(null);
};

const ensureNameFree = (
  organizationId: string,
  slot: { ownerId: string; vaultId: string | null; name: string; exceptId?: string },
): Result<null> => {
  const taken = secretNameTaken(organizationId, slot);
  if (taken.error) return taken;
  return taken.data ? fail("ALREADY_EXISTS", secretTakenMessage(slot.name)) : ok(null);
};

export const getSecret = (organizationId: string, viewerId: string, id: string): Result<SecretView> => {
  const view = findSecretView(organizationId, viewerId, id);
  if (view.error) return view;
  return view.data ? ok(view.data) : fail("SECRET_NOT_FOUND");
};

export const listSecrets = (
  organizationId: string,
  viewerId: string,
  query: ListSecretsQuery,
): Result<Page<SecretView>> => {
  if (query.vault && query.vault !== PERSONAL_VAULT) {
    const vault = requireVault(organizationId, viewerId, query.vault);
    if (vault.error) return vault;
  }
  return listSecretViews(organizationId, viewerId, query);
};

const changedKeys = (current: string[], next: string[]) => [...new Set(current).symmetricDifference(new Set(next))];

const findContent = <Content>(organizationId: string, id: string): Result<Content> => {
  const sealed = findSealedSecret(organizationId, id);
  if (sealed.error) return sealed;
  return sealed.data === null ? fail("SECRET_NOT_FOUND") : unseal<Content>(sealed.data, contextOf(organizationId, id));
};

const mergeFields = (
  organizationId: string,
  id: string,
  patches: NonNullable<UpdateSecretInput["fields"]>,
): Result<{ fields: SecretFieldPair[]; changed: boolean }> => {
  const stored = findContent<SecretFieldPair[]>(organizationId, id);
  if (stored.error) return stored;
  const kept = new Map(stored.data);
  const fields: SecretFieldPair[] = [];
  for (const { name, value = kept.get(name) } of patches) {
    if (value === undefined) return fail("INVALID_INPUT", secretFieldWithoutValueMessage(name));
    fields.push([name, value]);
  }
  const total = fields.reduce((length, [, value]) => length + value.length, 0);
  if (total > SECRET_FIELDS_TOTAL_MAX) return fail("INVALID_INPUT", SECRET_FIELDS_TOTAL_MESSAGE);
  const changed = fields.length !== kept.size || fields.some(([name, value]) => kept.get(name) !== value);
  return ok({ fields, changed });
};

const SITE_FIELD = "url";

const siteOf = (type: SecretType, pairs: SecretFieldPair[] | undefined) =>
  type === "login" ? pairs?.find(([name]) => name === SITE_FIELD)?.[1].trim() || null : null;

const contentPatch = (
  organizationId: string,
  current: SecretView,
  { value, fields }: UpdateSecretInput,
): Result<Pick<SecretRowPatch, "sealed" | "fieldNames" | "site" | "contentChanged">> => {
  const context = contextOf(organizationId, current.id);
  if (value !== undefined) {
    if (current.fieldNames) return fail("INVALID_INPUT", SECRET_VALUE_TYPE_MESSAGE);
    const stored = findContent<string>(organizationId, current.id);
    return ok({ sealed: seal(value, context), contentChanged: stored.error !== null || stored.data !== value });
  }
  if (!fields) return ok({});
  if (!current.fieldNames) return fail("INVALID_INPUT", SECRET_FIELDS_TYPE_MESSAGE);
  const merged = mergeFields(organizationId, current.id, fields);
  if (merged.error) return merged;
  const { fields: pairs, changed } = merged.data;
  return ok({
    sealed: seal(pairs, context),
    fieldNames: pairs.map(([name]) => name),
    site: siteOf(current.type, pairs),
    contentChanged: changed,
  });
};

export const createSecret = (
  organizationId: string,
  ownerId: string,
  { name, type, value, fields, vaultId, apiKeyIds, approval, receivedFrom }: CreateSecretInput,
): Result<SecretView> => {
  const editable = ensureEditableVault(organizationId, ownerId, vaultId);
  if (editable.error) return editable;
  const free = ensureNameFree(organizationId, { ownerId, vaultId, name });
  if (free.error) return free;
  const keys = ensureOwnKeys(organizationId, ownerId, apiKeyIds);
  if (keys.error) return keys;
  const id = crypto.randomUUID();
  const pairs = fields?.map((field): SecretFieldPair => [field.name, field.value]);
  const content = pairs ?? value;
  const inserted = insertSecret(organizationId, {
    id,
    name,
    type,
    sealed: seal(content, contextOf(organizationId, id)),
    fieldNames: fields?.map((field) => field.name) ?? null,
    site: siteOf(type, pairs),
    vaultId,
    ownerId,
    apiKeyIds,
    approval,
    receivedFrom,
  });
  return inserted.error ? inserted : getSecret(organizationId, ownerId, id);
};

const APPROVAL_STRICTNESS: Record<SecretApproval, number> = { never: 0, hour: 1, always: 2 };

const isReadable = (organizationId: string, id: string): Result<boolean> => {
  const granted = isSecretGranted(organizationId, id);
  if (granted.error || granted.data) return granted;
  return hasLiveRequests(organizationId, id, new Date().toISOString());
};

const widensAccess = (
  organizationId: string,
  current: SecretView,
  { name = current.name, vaultId = current.vaultId, approval = current.approval, apiKeyIds = [] }: UpdateSecretInput,
): Result<boolean> => {
  const owned = new Set(current.apiKeyIds);
  if (
    vaultId !== current.vaultId ||
    APPROVAL_STRICTNESS[approval] < APPROVAL_STRICTNESS[current.approval] ||
    apiKeyIds.some((id) => !owned.has(id))
  )
    return ok(true);
  return name === current.name ? ok(false) : isReadable(organizationId, current.id);
};

const ensureUnlocked = (
  organizationId: string,
  caller: SessionCaller,
  current: SecretView,
  input: UpdateSecretInput,
): Result<null> => {
  const widens = widensAccess(organizationId, current, input);
  if (widens.error) return widens;
  return widens.data ? requireUnlock(caller) : ok(null);
};

export const updateSecret = (
  organizationId: string,
  caller: SessionCaller,
  id: string,
  input: UpdateSecretInput,
): Result<SecretView> => {
  const viewerId = caller.userId;
  const found = getSecret(organizationId, viewerId, id);
  if (found.error) return found;
  const current = found.data;
  const { apiKeyIds, ...edits } = input;
  const touch = Object.values(edits).some((edit) => edit !== undefined);
  if (touch && current.level !== "edit") return fail("FORBIDDEN", SECRET_EDIT_FORBIDDEN_MESSAGE);
  const { name = current.name, vaultId = current.vaultId, approval } = edits;
  const moving = vaultId !== current.vaultId;
  if (moving) {
    const editable = ensureEditableVault(organizationId, viewerId, vaultId);
    if (editable.error) return editable;
  }
  const ownerId = moving && vaultId === null ? viewerId : current.ownerId;
  if (moving || name !== current.name) {
    const free = ensureNameFree(organizationId, { ownerId, vaultId, name, exceptId: id });
    if (free.error) return free;
  }
  const keys = ensureOwnKeys(organizationId, viewerId, apiKeyIds);
  if (keys.error) return keys;
  const content = contentPatch(organizationId, current, input);
  if (content.error) return content;
  const unlocked = ensureUnlocked(organizationId, caller, current, input);
  if (unlocked.error) return unlocked;
  const dropAll =
    moving || content.data.sealed !== undefined || (approval !== undefined && approval !== current.approval);
  const updated = updateSecretRow(organizationId, viewerId, id, {
    ...content.data,
    name,
    approval,
    apiKeyIds,
    move: moving ? { vaultId, ownerId } : undefined,
    touch,
    drop: dropAll ? "all" : apiKeyIds ? changedKeys(current.apiKeyIds, apiKeyIds) : [],
  });
  if (updated.error) return updated;
  notifySecretOwners([...updated.data, viewerId]);
  return getSecret(organizationId, viewerId, id);
};

export const deleteSecret = (organizationId: string, viewerId: string, id: string): Result<null> => {
  const current = getSecret(organizationId, viewerId, id);
  if (current.error) return current;
  if (current.data.level !== "edit") return fail("FORBIDDEN", SECRET_EDIT_FORBIDDEN_MESSAGE);
  const deleted = deleteSecretRow(organizationId, id);
  if (deleted.error) return deleted;
  notifySecretOwners([...deleted.data, viewerId]);
  return ok(null);
};

const openForReveal = (
  organizationId: string,
  id: string,
  hasFields: boolean,
  field: string | undefined,
): Result<RevealedSecretView> => {
  const sealed = findSealedSecret(organizationId, id);
  if (sealed.error) return sealed;
  if (sealed.data === null) return fail("SECRET_NOT_FOUND");
  const context = contextOf(organizationId, id);
  if (!hasFields) {
    const value = unseal<string>(sealed.data, context);
    return value.error ? value : ok({ value: value.data });
  }
  const pairs = unseal<SecretFieldPair[]>(sealed.data, context);
  if (pairs.error) return pairs;
  if (field === undefined) return ok({ fields: pairs.data.map(([name, value]) => ({ name, value })) });
  const pair = pairs.data.find(([name]) => name === field);
  return pair ? ok({ value: pair[1] }) : fail("STORAGE_FAILED");
};

export const listGrantedSecrets = (organizationId: string, apiKeyId: string): Result<GrantedSecretView[]> => {
  const keyOwner = findApiKeyOwner(apiKeyId);
  if (keyOwner.error) return keyOwner;
  return keyOwner.data ? listGrantedSecretNames(organizationId, keyOwner.data, apiKeyId) : ok([]);
};

export const openGrantedSecret = (
  organizationId: string,
  { id, sealed, fieldNames }: SecretGrant,
  { name, field }: ReadSecretInput,
): Result<SecretValueView> => {
  const context = contextOf(organizationId, id);
  if (!fieldNames) {
    const value = unseal<string>(sealed, context);
    return value.error ? value : ok({ name, value: value.data });
  }
  const pairs = unseal<SecretFieldPair[]>(sealed, context);
  if (pairs.error) return pairs;
  if (field === undefined) return ok({ name, fields: Object.fromEntries(pairs.data) });
  const pair = pairs.data.find(([fieldName]) => fieldName === field);
  return pair ? ok({ name, value: pair[1] }) : fail("STORAGE_FAILED");
};

export const listGrantedValues = (organizationId: string, apiKeyId: string): Result<string[]> => {
  const owner = findApiKeyOwner(apiKeyId);
  if (owner.error) return owner;
  if (!owner.data) return ok([]);
  const grants = findSecretGrants(organizationId, owner.data, apiKeyId);
  if (grants.error) return grants;
  return ok(
    grants.data.flatMap((grant) => {
      const opened = openGrantedSecret(organizationId, grant, { name: "" });
      if (opened.error) return [];
      return "value" in opened.data ? [opened.data.value] : Object.values(opened.data.fields);
    }),
  );
};

export const revealSecret = (
  organizationId: string,
  caller: SessionCaller,
  id: string,
  { field }: RevealSecretInput,
): Result<RevealedSecretView> => {
  const found = getSecret(organizationId, caller.userId, id);
  if (found.error) return found;
  const { name, level, fieldNames } = found.data;
  if (level !== "edit") return fail("FORBIDDEN", SECRET_EDIT_FORBIDDEN_MESSAGE);
  const unlocked = requireProtectedUnlock(caller);
  if (unlocked.error) return unlocked;
  if (field !== undefined && !fieldNames?.includes(field)) return fail("INVALID_INPUT", SECRET_UNKNOWN_FIELD_MESSAGE);
  const startedAt = performance.now();
  const opened = openForReveal(organizationId, id, fieldNames !== null, field);
  recordToolCall({
    organizationId,
    apiKeyId: null,
    callerUserId: caller.userId,
    source: RESERVED_SOURCES.runelay,
    tool: `${REVEAL_SECRET_TOOL}:${name}`,
    ok: !opened.error,
    errorCode: opened.error?.code,
    durationMs: performance.now() - startedAt,
  });
  return opened;
};
