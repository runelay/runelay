import {
  type AgentShareView,
  type CreateShareInput,
  fail,
  ok,
  type Result,
  type SharePayload,
  type ShareValidity,
} from "@runelay/shared";
import { sealShare, shareLink } from "@runelay/shared/share-crypto";
import { env } from "@/config/env";
import { newItemVisibility } from "@/modules/agent-settings/services/agent-visibility.service";
import { consumeRateLimit } from "@/modules/auth/services/rate-limit.service";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import { findMemory } from "@/modules/memories/services/memory.service";
import {
  AGENT_SHARE_NEEDS_KEY_MESSAGE,
  SHARE_CREATE_LIMIT_PER_MINUTE,
} from "@/modules/shares/constants/share.constants";
import { checkShareable, storeShare } from "@/modules/shares/services/share.service";
import type { ShareableItem } from "@/modules/shares/types/share.types";
import { allowSkill, exportSkills } from "@/modules/skills/services/skill.service";

type ItemKind = "memory" | "skill";

interface ShareOptions {
  validity: ShareValidity;
  oneTime: boolean;
}

interface Agent {
  organizationId: string;
  apiKeyId: string;
  viewerId: string;
}

const agentOf = ({ organizationId, apiKeyId, viewerId }: GatewayCaller): Result<Agent> => {
  if (!apiKeyId || !viewerId) return fail("FORBIDDEN", AGENT_SHARE_NEEDS_KEY_MESSAGE);
  const agent = { organizationId, apiKeyId, viewerId };
  const allowed = newItemVisibility({ organizationId, viewerId, authMethod: "api_key" }, "shared");
  if (allowed.error) return allowed;
  const limit = consumeRateLimit(`share-create:${viewerId}`, SHARE_CREATE_LIMIT_PER_MINUTE);
  return limit.allowed ? ok(agent) : fail("RATE_LIMITED");
};

const seal = async <Kind extends ItemKind>(
  agent: Agent,
  kind: Kind,
  item: ShareableItem,
  payload: SharePayload<Kind>,
  options: ShareOptions,
): Promise<Result<AgentShareView>> => {
  const { key, ...sealed } = await sealShare(kind, payload);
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
