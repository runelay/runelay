import { fail, ok, type Result, type SecretValueView } from "@runelay/shared";
import { env } from "@/config/env";
import { findApiKeyOwner } from "@/modules/api-keys/repositories/api-key.repository";
import { CODEMODE_MESSAGES } from "@/modules/gateway/constants/codemode.constants";
import {
  SECRET_DENIED_COOLDOWN_MS,
  SECRET_REQUEST_PENDING_MS,
  SECRET_REQUEST_RETENTION_MS,
  secretApprovalRequiredMessage,
  secretDeniedMessage,
  secretRequestUrl,
} from "@/modules/secrets/constants/secret-request.constants";
import { findSecretGrant } from "@/modules/secrets/repositories/secret.repository";
import {
  consumeApprovedRequests,
  findOrCreatePendingRequest,
  hasApprovedRequest,
  wasDeniedSince,
} from "@/modules/secrets/repositories/secret-request.repository";
import { readGrantedSecret } from "@/modules/secrets/services/secret.service";
import { notifySecretOwner } from "@/modules/secrets/services/secret-request-hub";
import type {
  PendingSecret,
  SecretAccess,
  SecretReadInput,
  SecretRequestKey,
} from "@/modules/secrets/types/secret.types";

const isoAt = (time: number) => new Date(time).toISOString();

const notGranted = (name: string) => fail("FORBIDDEN", CODEMODE_MESSAGES.secretNotGranted(name));

const requestApprovals = (
  ownerId: string,
  unapproved: { name: string; key: SecretRequestKey }[],
  now: number,
): Result<PendingSecret[]> => {
  const times = {
    now: isoAt(now),
    expiresAt: isoAt(now + SECRET_REQUEST_PENDING_MS),
    pruneBefore: isoAt(now - SECRET_REQUEST_RETENTION_MS),
  };
  const pending: PendingSecret[] = [];
  let created = false;
  for (const { name, key } of unapproved) {
    const request = findOrCreatePendingRequest(key, times);
    if (request.error) return request;
    pending.push({ name, requestId: request.data.id });
    created ||= request.data.created;
  }
  if (created) notifySecretOwner(ownerId);
  return ok(pending);
};

const checkAccess = (organizationId: string, apiKeyId: string, names: string[]): Result<SecretAccess> => {
  const owner = findApiKeyOwner(apiKeyId);
  if (owner.error) return owner;
  const ownerId = owner.data;
  const now = Date.now();
  const checkedAt = isoAt(now);
  const consumable: SecretRequestKey[] = [];
  const unapproved: { name: string; key: SecretRequestKey }[] = [];
  for (const name of names) {
    if (!ownerId) return notGranted(name);
    const grant = findSecretGrant(organizationId, ownerId, apiKeyId, name);
    if (grant.error) return grant;
    if (!grant.data) return notGranted(name);
    const { id: secretId, approval } = grant.data;
    if (approval === "never") continue;
    const key = { organizationId, secretId, apiKeyId, ownerId };
    const approved = hasApprovedRequest(key, checkedAt);
    if (approved.error) return approved;
    if (approved.data) {
      if (approval === "always") consumable.push(key);
      continue;
    }
    const denied = wasDeniedSince(key, isoAt(now - SECRET_DENIED_COOLDOWN_MS));
    if (denied.error) return denied;
    if (denied.data) return fail("FORBIDDEN", secretDeniedMessage(name));
    unapproved.push({ name, key });
  }
  const pending = ownerId ? requestApprovals(ownerId, unapproved, now) : ok([]);
  return pending.error ? pending : ok({ pending: pending.data, consumable, checkedAt });
};

const readAll = (organizationId: string, apiKeyId: string, names: string[]): Result<SecretValueView[]> => {
  const secrets: SecretValueView[] = [];
  for (const name of names) {
    const secret = readGrantedSecret(organizationId, apiKeyId, name);
    if (secret.error) return secret;
    if (!secret.data) return notGranted(name);
    secrets.push(secret.data);
  }
  return ok(secrets);
};

const approvalRequired = (pending: PendingSecret[]) => {
  const links = pending.map(({ requestId }) => ({ requestId, url: secretRequestUrl(env.PUBLIC_URL, requestId) }));
  const message = secretApprovalRequiredMessage(
    pending.map(({ name }) => name),
    links.map(({ url }) => url),
  );
  return fail("APPROVAL_REQUIRED", message, links[0]);
};

export const readApprovedSecrets = async ({
  organizationId,
  apiKeyId,
  names,
  wait,
  recheck = () => ok(null),
}: SecretReadInput): Promise<Result<SecretValueView[]>> => {
  let leave: (() => void) | null = null;
  try {
    for (;;) {
      const access = checkAccess(organizationId, apiKeyId, names);
      if (access.error) return access;
      const { pending, consumable, checkedAt } = access.data;
      if (pending.length === 0) {
        const allowed = recheck();
        if (allowed.error) return allowed;
        return consumeApprovedRequests(consumable, checkedAt, () => readAll(organizationId, apiKeyId, names));
      }
      leave ??= wait.enter();
      if (!leave || !(await wait.pause())) return approvalRequired(pending);
    }
  } finally {
    leave?.();
  }
};
