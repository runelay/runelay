import { createHash } from "node:crypto";
import {
  attemptSync,
  type CreateShareInput,
  fail,
  ok,
  type OpenedShareView,
  openShareSchema,
  type Result,
  SHARE_CIPHERTEXT_MAX,
  type ShareKind,
  type ShareSettingsView,
  type ShareView,
} from "@runelay/shared";
import { RESERVED_SOURCES } from "@/modules/activity/constants/activity.constants";
import { recordToolCall } from "@/modules/activity/repositories/activity.repository";
import { can, ensurePermission } from "@/modules/organizations/services/permission.service";
import { requireProtectedUnlock, requireUnlock } from "@/modules/protection/services/unlock.service";
import type { SessionCaller } from "@/modules/protection/types/protection.types";
import { sameText } from "@/modules/protection/utils/totp";
import {
  SHARE_IDLE_MS,
  SHARE_RECHECK_MS,
  SHARE_SETTINGS_FORBIDDEN_MESSAGE,
  SHARE_SWEEP_MS,
  SHARE_TOOLS,
  SHARE_VALIDITY_MS,
} from "@/modules/shares/constants/share.constants";
import {
  areShareLinksOn,
  deleteActiveShare,
  deleteDeadShares,
  deleteExpiredShares,
  insertShare,
  listShareViews,
  nextShareDeadline,
  saveShareLinks,
  takeShare,
} from "@/modules/shares/repositories/share.repository";
import { findShareable } from "@/modules/shares/services/shareable-item.service";
import type { ShareableItem, ShareScope } from "@/modules/shares/types/share.types";
import { describeError } from "@/shared/utils/safe-error";

const recordShare = (
  organizationId: string,
  event: keyof typeof SHARE_TOOLS,
  callerUserId: string | null,
  item: { kind: ShareKind; id: string; name: string; creatorId: string },
  apiKeyId: string | null = null,
) =>
  recordToolCall({
    organizationId,
    apiKeyId,
    callerUserId,
    source: RESERVED_SOURCES.runelay,
    tool: `${SHARE_TOOLS[event](item.kind)}:${item.name}`,
    sharedItem: item,
    ok: true,
    durationMs: 0,
  });

const scopeOf = (
  organizationId: string,
  viewerId: string,
  kind: ShareKind,
  ref: string,
): Result<{ item: ShareableItem; scope: ShareScope }> => {
  const item = findShareable(organizationId, viewerId, kind, ref);
  if (item.error) return item;
  const manages = can(organizationId, viewerId, "roles.manage");
  if (manages.error) return manages;
  const seesAll = manages.data && !item.data.editable.error;
  return ok({ item: item.data, scope: { organizationId, kind, itemId: item.data.id, viewerId, seesAll } });
};

export const checkShareable = (
  organizationId: string,
  creatorId: string,
  kind: ShareKind,
  ref: string,
): Result<ShareableItem> => {
  const item = findShareable(organizationId, creatorId, kind, ref);
  if (item.error) return item;
  if (item.data.editable.error) return item.data.editable;
  const enabled = areShareLinksOn(organizationId);
  if (enabled.error) return enabled;
  return enabled.data ? item : fail("SHARE_LINKS_DISABLED");
};

export const storeShare = (
  organizationId: string,
  creatorId: string,
  kind: ShareKind,
  item: ShareableItem,
  { validity, ...input }: CreateShareInput,
  apiKeyId: string | null = null,
): Result<ShareView> => {
  const { id: itemId, name } = item;
  if (input.ciphertext.length > SHARE_CIPHERTEXT_MAX[kind]) return fail("PAYLOAD_TOO_LARGE");
  const contentHash = item.contentHash();
  if (contentHash.error) return contentHash;
  const now = Date.now();
  const lasts = SHARE_VALIDITY_MS[validity];
  const inserted = insertShare(organizationId, {
    ...input,
    kind,
    itemId,
    creatorId,
    createdAt: new Date(now).toISOString(),
    expiresAt: lasts === null ? null : new Date(now + lasts).toISOString(),
    contentHash: contentHash.data,
  });
  if (inserted.error) return inserted;
  recordShare(organizationId, "created", creatorId, { kind, id: itemId, name, creatorId }, apiKeyId);
  const scope = { organizationId, kind, itemId, viewerId: creatorId, seesAll: false };
  const shares = listShareViews(scope, contentHash.data);
  if (shares.error) return shares;
  const created = shares.data.find(({ id }) => id === input.id);
  return created ? ok(created) : fail("STORAGE_FAILED");
};

export const createShare = (
  organizationId: string,
  caller: SessionCaller,
  kind: ShareKind,
  ref: string,
  input: CreateShareInput,
): Result<ShareView> => {
  const item = checkShareable(organizationId, caller.userId, kind, ref);
  if (item.error) return item;
  const unlocked = kind === "secret" ? requireProtectedUnlock(caller) : ok(null);
  return unlocked.error ? unlocked : storeShare(organizationId, caller.userId, kind, item.data, input);
};

export const listShares = (
  organizationId: string,
  viewerId: string,
  kind: ShareKind,
  ref: string,
): Result<ShareView[]> => {
  const found = scopeOf(organizationId, viewerId, kind, ref);
  if (found.error) return found;
  const contentHash = found.data.item.contentHash();
  return contentHash.error ? contentHash : listShareViews(found.data.scope, contentHash.data);
};

export const cancelShare = (
  organizationId: string,
  viewerId: string,
  kind: ShareKind,
  ref: string,
  id: string,
): Result<null> => {
  const found = scopeOf(organizationId, viewerId, kind, ref);
  if (found.error) return found;
  const { item, scope } = found.data;
  const cancelled = deleteActiveShare(scope, id);
  if (cancelled.error) return cancelled;
  if (!cancelled.data) return fail("SHARE_UNAVAILABLE");
  const { creatorId } = cancelled.data;
  recordShare(organizationId, "cancelled", viewerId, { kind, id: item.id, name: item.name, creatorId });
  return ok(null);
};

const NO_SHARE_HASH = "-".repeat(43);

const hashAccess = (access: string) =>
  createHash("sha256").update(Buffer.from(access, "base64url")).digest("base64url");

export const openShareLink = (id: string, body: unknown): Result<OpenedShareView> => {
  const input = openShareSchema.safeParse(body);
  if (!input.success) return fail("SHARE_UNAVAILABLE");
  const { access, confirm } = input.data;
  const hash = hashAccess(access);
  const taken = takeShare(id, (stored) => sameText(stored ?? NO_SHARE_HASH, hash), confirm);
  if (taken.error) return taken;
  if (!taken.data) return fail("SHARE_UNAVAILABLE");
  const { organizationId, kind, itemId, itemName, creatorId, ciphertext, nonce, expiresAt } = taken.data;
  const oneTime = taken.data.oneTime === 1;
  if (oneTime && !confirm) return ok({ kind, oneTime, expiresAt, sealed: null });
  recordShare(organizationId, "opened", null, { kind, id: itemId, name: itemName, creatorId });
  return ok({ kind, oneTime, expiresAt, sealed: { ciphertext, nonce } });
};

export const describeShareSettings = (organizationId: string, userId: string): Result<ShareSettingsView> => {
  const enabled = areShareLinksOn(organizationId);
  if (enabled.error) return enabled;
  const manages = can(organizationId, userId, "policies.manage");
  return manages.error ? manages : ok({ shareLinks: enabled.data, canManage: manages.data });
};

export const updateShareSettings = (
  organizationId: string,
  caller: SessionCaller,
  shareLinks: boolean,
): Result<ShareSettingsView> => {
  const allowed = ensurePermission(organizationId, caller.userId, "policies.manage", SHARE_SETTINGS_FORBIDDEN_MESSAGE);
  if (allowed.error) return allowed;
  const unlocked = requireUnlock(caller);
  if (unlocked.error) return unlocked;
  const saved = saveShareLinks(organizationId, shareLinks);
  return saved.error ? saved : ok({ shareLinks, canManage: true });
};

export const sweepShares = () => {
  const swept = attemptSync(() => deleteDeadShares(null), "STORAGE_FAILED");
  if (swept.error) console.error(describeError(swept.error));
  return !swept.error;
};

export const sweepDueShares = () => {
  const swept = attemptSync(() => {
    const deadline = nextShareDeadline();
    if (deadline > Date.now()) return deadline;
    deleteExpiredShares();
    return nextShareDeadline();
  }, "STORAGE_FAILED");
  if (swept.error) console.error(describeError(swept.error));
  return swept.data ?? Date.now() + SHARE_SWEEP_MS;
};

export const startShareSweep = () => {
  let recheckAt = 0;
  const tick = () => {
    const now = Date.now();
    if (now >= recheckAt) recheckAt = now + (sweepShares() ? SHARE_RECHECK_MS : SHARE_SWEEP_MS);
    const deadline = sweepDueShares();
    const interval = deadline === Infinity ? SHARE_IDLE_MS : SHARE_SWEEP_MS;
    const delay = Math.min(deadline, recheckAt, now + interval) - Date.now();
    setTimeout(tick, delay > 0 ? delay : SHARE_SWEEP_MS).unref();
  };
  tick();
};
