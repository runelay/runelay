import {
  type AgentShareView,
  attempt,
  type CreateShareInput,
  fail,
  ok,
  PERSONAL_VAULT,
  type ReadSecretInput,
  type Result,
  type SecretValueView,
  type ShareKind,
  type SharePayload,
  type ShareValidity,
} from "@runelay/shared";
import { sealShare, shareLink } from "@runelay/shared/share-crypto";
import { env } from "@/config/env";
import { newItemVisibility } from "@/modules/agent-settings/services/agent-visibility.service";
import { consumeRateLimit } from "@/modules/auth/services/rate-limit.service";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import { findMemory } from "@/modules/memories/services/memory.service";
import { isProtected } from "@/modules/protection/services/unlock.service";
import { findGrantedSecret, readApprovedSecrets } from "@/modules/secrets/services/secret-gate.service";
import { getSecret } from "@/modules/secrets/services/secret.service";
import type { SecretWait } from "@/modules/secrets/types/secret.types";
import {
  AGENT_SHARE_NEEDS_KEY_MESSAGE,
  AGENT_SHARE_UNSEALABLE_MESSAGE,
  SHARE_CREATE_LIMIT_PER_MINUTE,
} from "@/modules/shares/constants/share.constants";
import { checkShareable, storeShare } from "@/modules/shares/services/share.service";
import type { ShareableItem } from "@/modules/shares/types/share.types";
import { allowSkill, exportSkills } from "@/modules/skills/services/skill.service";

interface ShareOptions {
  validity: ShareValidity;
  oneTime: boolean;
}

interface Agent {
  organizationId: string;
  apiKeyId: string;
  viewerId: string;
}

const sharingAllowed = ({ organizationId, viewerId }: Agent): Result<null> => {
  const allowed = newItemVisibility({ organizationId, viewerId, authMethod: "api_key" }, "shared");
  return allowed.error ? allowed : ok(null);
};

const agentOf = ({ organizationId, apiKeyId, viewerId }: GatewayCaller): Result<Agent> => {
  if (!apiKeyId || !viewerId) return fail("FORBIDDEN", AGENT_SHARE_NEEDS_KEY_MESSAGE);
  const agent = { organizationId, apiKeyId, viewerId };
  const allowed = sharingAllowed(agent);
  if (allowed.error) return allowed;
  const limit = consumeRateLimit(`share-create:${viewerId}`, SHARE_CREATE_LIMIT_PER_MINUTE);
  return limit.allowed ? ok(agent) : fail("RATE_LIMITED");
};

const seal = async <Kind extends ShareKind>(
  agent: Agent,
  kind: Kind,
  item: ShareableItem,
  payload: SharePayload<Kind>,
  options: ShareOptions,
): Promise<Result<AgentShareView>> => {
  const sealing = await attempt(() => sealShare(kind, payload), "INVALID_INPUT");
  if (sealing.error) return fail("INVALID_INPUT", AGENT_SHARE_UNSEALABLE_MESSAGE);
  const { key, ...sealed } = sealing.data;
  const input: CreateShareInput = { ...sealed, ...options };
  const stored = storeShare(agent.organizationId, agent.viewerId, kind, item, input, agent.apiKeyId);
  if (stored.error) return stored;
  return ok({
    url: shareLink(env.PUBLIC_URL, { id: stored.data.id, key }),
    kind,
    name: item.name,
    oneTime: options.oneTime,
    expiresAt: stored.data.expiresAt,
  });
};

export const shareMemoryForAgent = async (
  caller: GatewayCaller,
  slug: string,
  options: ShareOptions,
): Promise<Result<AgentShareView>> => {
  const agent = agentOf(caller);
  if (agent.error) return agent;
  const { organizationId, viewerId } = agent.data;
  const item = checkShareable(organizationId, viewerId, "memory", slug);
  if (item.error) return item;
  const memory = findMemory(organizationId, slug, viewerId);
  if (memory.error) return memory;
  const { name, description, type, body } = memory.data;
  return seal(agent.data, "memory", item.data, { name, description, type, body }, options);
};

export const shareSkillForAgent = async (
  caller: GatewayCaller,
  slug: string,
  options: ShareOptions,
): Promise<Result<AgentShareView>> => {
  const agent = agentOf(caller);
  if (agent.error) return agent;
  const { organizationId, viewerId } = agent.data;
  const usable = allowSkill({ organizationId, viewerId, authMethod: "api_key" }, slug);
  if (usable.error) return usable;
  const item = checkShareable(organizationId, viewerId, "skill", slug);
  if (item.error) return item;
  const exported = exportSkills(organizationId, [slug], viewerId);
  if (exported.error) return exported;
  const [skill] = exported.data;
  if (!skill) return fail("SKILL_NOT_FOUND");
  const { name, description, body, files } = skill;
  return seal(agent.data, "skill", item.data, { name, description, body, files }, options);
};

const secretPayload = (name: string, type: SharePayload<"secret">["type"], secret: SecretValueView) =>
  "value" in secret
    ? { name, type, value: secret.value }
    : { name, type, fields: Object.entries(secret.fields).map(([field, value]) => ({ name: field, value })) };

export const shareSecretForAgent = async (
  caller: GatewayCaller,
  ref: Pick<ReadSecretInput, "name" | "vault">,
  validity: ShareValidity,
  wait: SecretWait,
): Promise<Result<AgentShareView>> => {
  const agent = agentOf(caller);
  if (agent.error) return agent;
  const { organizationId, apiKeyId, viewerId } = agent.data;
  const protectedOwner = isProtected(viewerId);
  if (protectedOwner.error) return protectedOwner;
  if (!protectedOwner.data) return fail("PROTECTION_REQUIRED");
  const grant = findGrantedSecret(organizationId, apiKeyId, ref);
  if (grant.error) return grant;
  const secretId = grant.data.id;
  const shareable = () => checkShareable(organizationId, viewerId, "secret", secretId);
  const item = shareable();
  if (item.error) return item;
  const secret = getSecret(organizationId, viewerId, secretId);
  if (secret.error) return secret;
  const read = await readApprovedSecrets({
    organizationId,
    apiKeyId,
    refs: [{ name: ref.name, vault: grant.data.vaultName ?? PERSONAL_VAULT }],
    purpose: "share",
    wait,
    recheck: () => {
      const allowed = sharingAllowed(agent.data);
      if (allowed.error) return allowed;
      const same = findGrantedSecret(organizationId, apiKeyId, ref);
      if (same.error) return same;
      if (same.data.id !== secretId) return fail("CONFLICT");
      const still = shareable();
      return still.error ? still : ok(null);
    },
  });
  if (read.error) return read;
  const [value] = read.data;
  if (!value) return fail("SECRET_NOT_FOUND");
  const payload = secretPayload(secret.data.name, secret.data.type, value);
  return seal(agent.data, "secret", item.data, payload, { validity, oneTime: true });
};
