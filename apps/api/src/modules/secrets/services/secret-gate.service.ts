import {
  fail,
  ok,
  PERSONAL_VAULT,
  type ReadSecretInput,
  type Result,
  type SecretRequestPurpose,
  type SecretValueView,
} from "@runelay/shared";
import { env } from "@/config/env";
import { findApiKeyOwner } from "@/modules/api-keys/repositories/api-key.repository";
import { CODEMODE_MESSAGES } from "@/modules/gateway/constants/codemode.constants";
import {
  SECRET_DENIED_COOLDOWN_MS,
  SECRET_REQUEST_PENDING_MS,
  SECRET_REQUEST_RETENTION_MS,
  secretAmbiguousMessage,
  secretApprovalRequiredMessage,
  secretDeniedMessage,
  secretFieldRequiredMessage,
  secretRequestUrl,
  secretShareApprovalRequiredMessage,
  secretShareDeniedMessage,
  secretUnknownFieldMessage,
  secretWithoutFieldsMessage,
} from "@/modules/secrets/constants/secret-request.constants";
import { findSecretGrants } from "@/modules/secrets/repositories/secret.repository";
import {
  consumeApprovedRequests,
  findOrCreatePendingRequest,
  hasApprovedRequest,
  wasDeniedSince,
} from "@/modules/secrets/repositories/secret-request.repository";
import { openGrantedSecret } from "@/modules/secrets/services/secret.service";
import { notifySecretOwner } from "@/modules/secrets/services/secret-request-hub";
import type {
  PendingSecret,
  SecretAccess,
  SecretGrant,
  SecretReadInput,
  SecretRequestKey,
  UnapprovedSecret,
} from "@/modules/secrets/types/secret.types";
import { foldVault } from "@/modules/secrets/utils/fold-vault";

const isoAt = (time: number) => new Date(time).toISOString();

const notGranted = (name: string) => fail("FORBIDDEN", CODEMODE_MESSAGES.secretNotGranted(name));

type ReadScope = Required<
  Pick<
    SecretReadInput,
    "organizationId" | "apiKeyId" | "refs" | "singleValue" | "destination" | "destinationShared" | "purpose"
  >
>;

const vaultOf = ({ vaultName }: SecretGrant) => vaultName ?? PERSONAL_VAULT;

const checkField = (
  { fieldNames }: SecretGrant,
  { name, field }: ReadSecretInput,
  singleValue: boolean,
): Result<null> => {
  if (!fieldNames) return field === undefined ? ok(null) : fail("INVALID_INPUT", secretWithoutFieldsMessage(name));
  if (field === undefined)
    return singleValue ? fail("INVALID_INPUT", secretFieldRequiredMessage(name, fieldNames)) : ok(null);
  return fieldNames.includes(field) ? ok(null) : fail("INVALID_INPUT", secretUnknownFieldMessage(name, fieldNames));
};

const resolveGrant = (
  { organizationId, apiKeyId, singleValue }: ReadScope,
  ownerId: string | null,
  ref: ReadSecretInput,
): Result<SecretGrant> => {
  const { name, vault } = ref;
  if (!ownerId) return notGranted(name);
  const grants = findSecretGrants(organizationId, ownerId, apiKeyId, name);
  if (grants.error) return grants;
  const matches =
    vault === undefined ? grants.data : grants.data.filter((grant) => foldVault(vaultOf(grant)) === foldVault(vault));
  const [grant, ...others] = matches;
  if (!grant) return notGranted(name);
  if (others.length > 0) return fail("INVALID_INPUT", secretAmbiguousMessage(name, matches.map(vaultOf)));
  const field = checkField(grant, ref, singleValue);
  return field.error ? field : ok(grant);
};

export const findGrantedSecret = (
  organizationId: string,
  apiKeyId: string,
  ref: ReadSecretInput,
): Result<SecretGrant> => {
  const owner = findApiKeyOwner(apiKeyId);
  if (owner.error) return owner;
  const scope = { organizationId, apiKeyId, refs: [ref], singleValue: false };
  return resolveGrant({ ...scope, destination: null, destinationShared: true, purpose: "read" }, owner.data, ref);
};

const requestApprovals = (
  ownerId: string,
  unapproved: Iterable<UnapprovedSecret>,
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

const checkAccess = (scope: ReadScope): Result<SecretAccess> => {
  const { organizationId, apiKeyId, refs, destination, destinationShared, purpose } = scope;
  const sharing = purpose === "share";
  const owner = findApiKeyOwner(apiKeyId);
  if (owner.error) return owner;
  const ownerId = owner.data;
  const now = Date.now();
  const checkedAt = isoAt(now);
  const consumable = new Map<string, SecretRequestKey>();
  const unapproved = new Map<string, UnapprovedSecret>();
  for (const ref of refs) {
    const { name } = ref;
    const grant = resolveGrant(scope, ownerId, ref);
    if (grant.error) return grant;
    if (!ownerId) return notGranted(name);
    const { id: secretId, approval } = grant.data;
    if (approval === "never" && !sharing) continue;
    const key = { organizationId, secretId, apiKeyId, ownerId, destination, destinationShared, purpose };
    const approved = hasApprovedRequest(key, checkedAt);
    if (approved.error) return approved;
    if (approved.data) {
      if (approval === "always" || sharing) consumable.set(secretId, key);
      continue;
    }
    const denied = wasDeniedSince(key, isoAt(now - SECRET_DENIED_COOLDOWN_MS));
    if (denied.error) return denied;
    if (denied.data) return fail("FORBIDDEN", (sharing ? secretShareDeniedMessage : secretDeniedMessage)(name));
    unapproved.set(secretId, { name, key });
  }
  const pending = ownerId ? requestApprovals(ownerId, unapproved.values(), now) : ok([]);
  return pending.error ? pending : ok({ pending: pending.data, consumable: [...consumable.values()], checkedAt });
};

const readAll = (scope: ReadScope): Result<SecretValueView[]> => {
  const owner = findApiKeyOwner(scope.apiKeyId);
  if (owner.error) return owner;
  const secrets: SecretValueView[] = [];
  for (const ref of scope.refs) {
    const grant = resolveGrant(scope, owner.data, ref);
    if (grant.error) return grant;
    const secret = openGrantedSecret(scope.organizationId, grant.data, ref);
    if (secret.error) return secret;
    secrets.push(secret.data);
  }
  return ok(secrets);
};

const approvalRequired = (pending: PendingSecret[], purpose: SecretRequestPurpose) => {
  const links = pending.map(({ requestId }) => ({ requestId, url: secretRequestUrl(env.PUBLIC_URL, requestId) }));
  const describe = purpose === "share" ? secretShareApprovalRequiredMessage : secretApprovalRequiredMessage;
  const message = describe(
    pending.map(({ name }) => name),
    links.map(({ url }) => url),
  );
  return fail("APPROVAL_REQUIRED", message, links[0]);
};

export const readApprovedSecrets = async ({
  organizationId,
  apiKeyId,
  refs,
  singleValue = false,
  destination = null,
  destinationShared = true,
  purpose = "read",
  wait,
  recheck = () => ok(null),
}: SecretReadInput): Promise<Result<SecretValueView[]>> => {
  const scope = { organizationId, apiKeyId, refs, singleValue, destination, destinationShared, purpose };
  let leave: (() => void) | null = null;
  try {
    for (;;) {
      const access = checkAccess(scope);
      if (access.error) return access;
      const { pending, consumable, checkedAt } = access.data;
      if (pending.length === 0) {
        const allowed = recheck();
        if (allowed.error) return allowed;
        return consumeApprovedRequests(consumable, checkedAt, () => readAll(scope));
      }
      leave ??= wait.enter();
      if (!leave || !(await wait.pause())) return approvalRequired(pending, purpose);
    }
  } finally {
    leave?.();
  }
};
