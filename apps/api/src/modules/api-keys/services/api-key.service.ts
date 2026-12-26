import { defaultKeyHasher } from "@better-auth/api-key";
import {
  type AgentApiKeyView,
  type AgentKeyCheckView,
  type AuditEventView,
  attempt,
  type CreatedApiKeyView,
  fail,
  type KeyActivityInput,
  ok,
  type Page,
  type Result,
} from "@runelay/shared";
import { AGENT_KEY_ISSUE_MESSAGE } from "@/modules/api-keys/constants/api-key.constants";
import {
  deleteApiKeyRow,
  findApiKeyIdsByName,
  findApiKeyView,
  findOrganizationOwner,
  holdsSecretGrants,
  ownedKeyMatches,
  replaceApiKeyRows,
  saveApiKeyOwner,
  wasIssuedByKey,
} from "@/modules/api-keys/repositories/api-key.repository";
import { listKeyActivity as listKeyActivityRows } from "@/modules/api-keys/repositories/audit.repository";
import { auth } from "@/modules/auth/lib/better-auth";
import { API_KEY_MANAGE_FORBIDDEN_MESSAGE } from "@/modules/organizations/constants/role.constants";
import { accessOf, ensurePermission } from "@/modules/organizations/services/permission.service";
import { requireUnlock } from "@/modules/protection/services/unlock.service";
import type { SessionCaller } from "@/modules/protection/types/protection.types";

export {
  deleteApiKeyRow as deleteApiKey,
  listApiKeyViews as listApiKeys,
} from "@/modules/api-keys/repositories/api-key.repository";

export const createApiKey = async (
  organizationId: string,
  userId: string,
  name: string,
  expiresIn?: number,
  issuedByKeyId: string | null = null,
): Promise<Result<CreatedApiKeyView>> => {
  const access = accessOf(organizationId, userId);
  if (access.error) return access;
  if (!access.data.role || access.data.role === "viewer") return fail("FORBIDDEN");
  const issuer = findOrganizationOwner(organizationId);
  if (issuer.error) return issuer;
  const created = await attempt(
    () => auth.api.createApiKey({ body: { name, organizationId, userId: issuer.data, expiresIn } }),
    "STORAGE_FAILED",
  );
  if (created.error) return created;
  const owned = saveApiKeyOwner(organizationId, created.data.id, userId, issuedByKeyId);
  if (owned.error) {
    deleteApiKeyRow(organizationId, created.data.id);
    return owned;
  }
  const view = findApiKeyView(organizationId, created.data.id);
  if (view.error) return view;
  return ok({ ...view.data, key: created.data.key });
};

export const issueSessionApiKey = async (
  organizationId: string,
  caller: SessionCaller,
  name: string,
): Promise<Result<CreatedApiKeyView>> => {
  const unlocked = requireUnlock(caller);
  return unlocked.error ? unlocked : createApiKey(organizationId, caller.userId, name);
};

const MIN_AGENT_KEY_TTL_SECONDS = 24 * 60 * 60;
const AGENT_KEY_TTL_MARGIN_SECONDS = 5;

const inheritedTtl = (organizationId: string, callerKeyId: string): Result<number | undefined> => {
  const caller = findApiKeyView(organizationId, callerKeyId);
  if (caller.error) return caller;
  if (!caller.data.expiresAt) return ok(undefined);
  const remaining =
    Math.floor((new Date(caller.data.expiresAt).getTime() - Date.now()) / 1000) - AGENT_KEY_TTL_MARGIN_SECONDS;
  return remaining < MIN_AGENT_KEY_TTL_SECONDS ? fail("API_KEY_EXPIRING") : ok(remaining);
};

export const issueAgentApiKey = async (
  organizationId: string,
  ownerId: string | null,
  callerKeyId: string,
  name: string,
): Promise<Result<AgentApiKeyView>> => {
  if (!ownerId) return fail("FORBIDDEN");
  const issued = wasIssuedByKey(organizationId, callerKeyId);
  if (issued.error) return issued;
  if (issued.data) return fail("FORBIDDEN", AGENT_KEY_ISSUE_MESSAGE);
  const ttl = inheritedTtl(organizationId, callerKeyId);
  if (ttl.error) return ttl;
  const previous = findApiKeyIdsByName(organizationId, ownerId, name, callerKeyId);
  if (previous.error) return previous;
  const replacesGrants = holdsSecretGrants(organizationId, previous.data);
  if (replacesGrants.error) return replacesGrants;
  if (replacesGrants.data) {
    const unlocked = requireUnlock({ userId: ownerId, sessionId: null, unlockToken: null });
    if (unlocked.error) return unlocked;
  }
  const created = await createApiKey(organizationId, ownerId, name, ttl.data, callerKeyId);
  if (created.error) return created;
  const caller = findApiKeyView(organizationId, callerKeyId);
  if (caller.error) {
    deleteApiKeyRow(organizationId, created.data.id);
    return caller;
  }
  const replaced = replaceApiKeyRows(organizationId, previous.data, created.data.id);
  if (replaced.error) {
    deleteApiKeyRow(organizationId, created.data.id);
    return replaced;
  }
  return ok({ ...created.data, rotated: previous.data.length });
};

export const checkAgentApiKey = async (
  organizationId: string,
  ownerId: string | null,
  name: string,
  key: string,
): Promise<Result<AgentKeyCheckView>> => {
  if (!ownerId) return ok({ valid: false });
  const valid = ownedKeyMatches(organizationId, ownerId, name, await defaultKeyHasher(key));
  return valid.error ? valid : ok({ valid: valid.data });
};

const ensureKeyAccess = (organizationId: string, actorId: string, id: string): Result<null> => {
  const view = findApiKeyView(organizationId, id);
  if (view.error) return view;
  if (view.data.ownerId === actorId) return ok(null);
  const allowed = ensurePermission(organizationId, actorId, "apiKeys.manage", API_KEY_MANAGE_FORBIDDEN_MESSAGE);
  return allowed.error ? allowed : ok(null);
};

export const listKeyActivity = (
  organizationId: string,
  actorId: string,
  id: string,
  input: KeyActivityInput,
): Result<Page<AuditEventView>> => {
  const allowed = ensureKeyAccess(organizationId, actorId, id);
  return allowed.error ? allowed : listKeyActivityRows(organizationId, id, input, actorId);
};

export const removeApiKey = (organizationId: string, actorId: string, id: string): Result<null> => {
  const allowed = ensureKeyAccess(organizationId, actorId, id);
  return allowed.error ? allowed : deleteApiKeyRow(organizationId, id);
};
