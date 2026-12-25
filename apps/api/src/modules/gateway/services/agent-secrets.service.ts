import { createHmac } from "node:crypto";
import {
  type CreateAgentSecretInput,
  type CreatedAgentSecretView,
  fail,
  ok,
  PERSONAL_VAULT,
  type Result,
} from "@runelay/shared";
import { RESERVED_SOURCES } from "@/modules/activity/constants/activity.constants";
import { findApiKeyOwner } from "@/modules/api-keys/repositories/api-key.repository";
import { CODEMODE_MESSAGES, CREATE_SECRET_TOOL } from "@/modules/gateway/constants/codemode.constants";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import { ROLE_FORBIDDEN_MESSAGE } from "@/modules/organizations/constants/role.constants";
import { accessOf } from "@/modules/organizations/services/permission.service";
import { checkToolPolicy } from "@/modules/policies/services/policy-gate.service";
import { listVaultRows } from "@/modules/secrets/repositories/secret-vault.repository";
import { createSecret } from "@/modules/secrets/services/secret.service";
import { foldVault } from "@/modules/secrets/utils/fold-vault";
import { deriveKey } from "@/shared/crypto";

const contentDigest = (content: unknown) =>
  createHmac("sha256", deriveKey("agent-secret")).update(JSON.stringify(content)).digest("hex");

const findTargetVault = (
  organizationId: string,
  ownerId: string,
  vault: string,
): Result<{ id: string | null; name: string }> => {
  if (foldVault(vault) === PERSONAL_VAULT) return ok({ id: null, name: PERSONAL_VAULT });
  const vaults = listVaultRows(organizationId, ownerId);
  if (vaults.error) return vaults;
  const target = vaults.data.find(({ name, level }) => level === "edit" && foldVault(name) === foldVault(vault));
  return target ? ok({ id: target.id, name: target.name }) : fail("SECRET_VAULT_NOT_FOUND");
};

export const createAgentSecret = (
  caller: GatewayCaller,
  { name, type, value, fields, vault }: CreateAgentSecretInput,
): Result<CreatedAgentSecretView> => {
  const { organizationId, apiKeyId } = caller;
  if (!apiKeyId) return fail("FORBIDDEN", CODEMODE_MESSAGES.secretCreateNeedsOwner);
  const owner = findApiKeyOwner(apiKeyId);
  if (owner.error) return owner;
  const ownerId = owner.data;
  if (!ownerId) return fail("FORBIDDEN", CODEMODE_MESSAGES.secretCreateNeedsOwner);
  const access = accessOf(organizationId, ownerId);
  if (access.error) return access;
  if (access.data.role === null || access.data.role === "viewer") return fail("FORBIDDEN", ROLE_FORBIDDEN_MESSAGE);
  const target = findTargetVault(organizationId, ownerId, vault);
  if (target.error) return target;
  const described = { name, type, vault: target.data.name, fields: fields?.map((field) => field.name) };
  const shown = target.data.id === null ? { type, vault: PERSONAL_VAULT } : described;
  const content = contentDigest({ value, fields });
  const allowed = checkToolPolicy(
    caller,
    RESERVED_SOURCES.runelay,
    CREATE_SECRET_TOOL,
    { ...described, vaultId: target.data.id, content },
    shown,
  );
  if (allowed.error) return allowed;
  const created = createSecret(organizationId, ownerId, {
    name,
    type,
    value,
    fields,
    vaultId: target.data.id,
    apiKeyIds: [apiKeyId],
    approval: "hour",
  });
  return created.error ? created : ok({ name, vault: target.data.name, type });
};
