import { fail, ok, type Result, type TeamPermission } from "@runelay/shared";
import { findAgentGovernance } from "@/modules/agent-settings/repositories/agent-settings.repository";
import { originOf } from "@/modules/knowledge/repositories/item.repository";
import type { KnowledgeCaller } from "@/modules/knowledge/types/knowledge.types";
import { accessOf } from "@/modules/organizations/services/permission.service";

export interface KnowledgeRights {
  human: boolean;
  has: (permission: TeamPermission) => boolean;
  reviews: boolean;
}

export const rightsOf = (caller: KnowledgeCaller): Result<KnowledgeRights> => {
  if (!caller.viewerId) return fail("FORBIDDEN");
  const access = accessOf(caller.organizationId, caller.viewerId);
  if (access.error) return access;
  const has = (permission: TeamPermission) => access.data.permissions.includes(permission);
  const human = originOf(caller) === "human";
  if (human || !has("knowledge.review") || !has("approvals.agent")) {
    return ok({ human, has, reviews: human && has("knowledge.review") });
  }
  const governed = findAgentGovernance(caller.organizationId);
  return governed.error ? governed : ok({ human, has, reviews: governed.data });
};
