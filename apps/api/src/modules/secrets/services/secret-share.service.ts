import { createHash } from "node:crypto";
import {
  attemptSync,
  type CreateSecretShareInput,
  fail,
  type OpenedShareView,
  ok,
  openSecretShareSchema,
  type Result,
  type SecretShareView,
  type SecretView,
  type ShareSettingsView,
} from "@runelay/shared";
import { RESERVED_SOURCES } from "@/modules/activity/constants/activity.constants";
import { recordToolCall } from "@/modules/activity/repositories/activity.repository";
import { can, ensurePermission } from "@/modules/organizations/services/permission.service";
import { requireProtectedUnlock, requireUnlock } from "@/modules/protection/services/unlock.service";
import type { SessionCaller } from "@/modules/protection/types/protection.types";
import { sameText } from "@/modules/protection/utils/totp";
import { SECRET_EDIT_FORBIDDEN_MESSAGE } from "@/modules/secrets/constants/secret.constants";
import {
  SHARE_SETTINGS_FORBIDDEN_MESSAGE,
  SHARE_SWEEP_MS,
  SHARE_TOOLS,
  SHARE_VALIDITY_MS,
} from "@/modules/secrets/constants/secret-share.constants";
import {
  areSecretLinksOn,
  deleteActiveShare,
  deleteDeadShares,
  insertShare,
  listShareViews,
  saveSecretLinks,
  takeShare,
} from "@/modules/secrets/repositories/secret-share.repository";
import { getSecret } from "@/modules/secrets/services/secret.service";
import type { ShareScope } from "@/modules/secrets/types/secret-share.types";
import { describeError } from "@/shared/utils/safe-error";

const recordShare = (
  organizationId: string,
  event: keyof typeof SHARE_TOOLS,
  callerUserId: string | null,
  secret: { id: string; name: string; creatorId: string },
) =>
  recordToolCall({
    organizationId,
    apiKeyId: null,
    callerUserId,
    source: RESERVED_SOURCES.runelay,
    tool: `${SHARE_TOOLS[event]}:${secret.name}`,
    sharedSecret: secret,
    ok: true,
    durationMs: 0,
  });

const scopeOf = (organizationId: string, viewerId: string, secret: SecretView): Result<ShareScope> => {
  const manages = can(organizationId, viewerId, "roles.manage");
  if (manages.error) return manages;
  const seesAll = manages.data && secret.vaultId !== null && secret.level === "edit";
  return ok({ organizationId, secretId: secret.id, viewerId, seesAll });
};

export const createSecretShare = (
  organizationId: string,
  caller: SessionCaller,
  secretId: string,
  { validity, ...input }: CreateSecretShareInput,
): Result<SecretShareView> => {
  const secret = getSecret(organizationId, caller.userId, secretId);
  if (secret.error) return secret;
  if (secret.data.level !== "edit") return fail("FORBIDDEN", SECRET_EDIT_FORBIDDEN_MESSAGE);
  const enabled = areSecretLinksOn(organizationId);
  if (enabled.error) return enabled;
  if (!enabled.data) return fail("SHARE_LINKS_DISABLED");
  const unlocked = requireProtectedUnlock(caller);
  if (unlocked.error) return unlocked;
  const now = Date.now();
  const inserted = insertShare(organizationId, {
    ...input,
    secretId,
    creatorId: caller.userId,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + SHARE_VALIDITY_MS[validity]).toISOString(),
  });
  if (inserted.error) return inserted;
  recordShare(organizationId, "created", caller.userId, {
    id: secretId,
    name: secret.data.name,
    creatorId: caller.userId,
  });
  const shares = listShareViews({ organizationId, secretId, viewerId: caller.userId, seesAll: false });
  if (shares.error) return shares;
  const created = shares.data.find(({ id }) => id === input.id);
  return created ? ok(created) : fail("STORAGE_FAILED");
};

export const listSecretShares = (
  organizationId: string,
  viewerId: string,
  secretId: string,
): Result<SecretShareView[]> => {
  const secret = getSecret(organizationId, viewerId, secretId);
  if (secret.error) return secret;
  const scope = scopeOf(organizationId, viewerId, secret.data);
  return scope.error ? scope : listShareViews(scope.data);
};

export const cancelSecretShare = (
  organizationId: string,
  viewerId: string,
  secretId: string,
  id: string,
): Result<null> => {
  const secret = getSecret(organizationId, viewerId, secretId);
  if (secret.error) return secret;
  const scope = scopeOf(organizationId, viewerId, secret.data);
  if (scope.error) return scope;
  const cancelled = deleteActiveShare(scope.data, id);
  if (cancelled.error) return cancelled;
  if (!cancelled.data) return fail("SHARE_UNAVAILABLE");
  const { creatorId } = cancelled.data;
  recordShare(organizationId, "cancelled", viewerId, { id: secretId, name: secret.data.name, creatorId });
  return ok(null);
};

const NO_SHARE_HASH = "-".repeat(43);

const hashAccess = (access: string) =>
  createHash("sha256").update(Buffer.from(access, "base64url")).digest("base64url");

export const openSecretShare = (id: string, body: unknown): Result<OpenedShareView> => {
  const input = openSecretShareSchema.safeParse(body);
  if (!input.success) return fail("SHARE_UNAVAILABLE");
  const { access, confirm } = input.data;
  const hash = hashAccess(access);
  const taken = takeShare(id, (stored) => sameText(stored ?? NO_SHARE_HASH, hash), confirm);
  if (taken.error) return taken;
  if (!taken.data) return fail("SHARE_UNAVAILABLE");
  const { organizationId, secretId, secretName, creatorId, ciphertext, nonce, expiresAt } = taken.data;
  const oneTime = taken.data.oneTime === 1;
  if (oneTime && !confirm) return ok({ oneTime, expiresAt, sealed: null });
  recordShare(organizationId, "opened", null, { id: secretId, name: secretName, creatorId });
  return ok({ oneTime, expiresAt, sealed: { ciphertext, nonce } });
};

export const describeShareSettings = (organizationId: string, userId: string): Result<ShareSettingsView> => {
  const enabled = areSecretLinksOn(organizationId);
  if (enabled.error) return enabled;
  const manages = can(organizationId, userId, "policies.manage");
  return manages.error ? manages : ok({ secretLinks: enabled.data, canManage: manages.data });
};

export const updateShareSettings = (
  organizationId: string,
  caller: SessionCaller,
  secretLinks: boolean,
): Result<ShareSettingsView> => {
  const allowed = ensurePermission(organizationId, caller.userId, "policies.manage", SHARE_SETTINGS_FORBIDDEN_MESSAGE);
  if (allowed.error) return allowed;
  const unlocked = requireUnlock(caller);
  if (unlocked.error) return unlocked;
  const saved = saveSecretLinks(organizationId, secretLinks);
  return saved.error ? saved : ok({ secretLinks, canManage: true });
};

export const sweepShares = () => {
  const swept = attemptSync(() => deleteDeadShares(null), "STORAGE_FAILED");
  if (swept.error) console.error(describeError(swept.error));
};

export const startShareSweep = () => {
  sweepShares();
  setInterval(sweepShares, SHARE_SWEEP_MS).unref();
};
