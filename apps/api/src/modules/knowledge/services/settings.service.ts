import { type KnowledgeCapabilities, type KnowledgeSettingsInput, ok, type Result } from "@runelay/shared";
import { reviewRequired, saveReviewRequired } from "@/modules/knowledge/repositories/settings.repository";
import { rightsOf } from "@/modules/knowledge/services/access.service";
import type { KnowledgeCaller } from "@/modules/knowledge/types/knowledge.types";
import { reading } from "@/modules/knowledge/utils/result";
import { requireUnlock } from "@/modules/protection/services/unlock.service";
import type { SessionCaller } from "@/modules/protection/types/protection.types";

export const describeCapabilities = (caller: KnowledgeCaller): Result<KnowledgeCapabilities> =>
  reading(() => {
    const rights = rightsOf(caller);
    if (rights.error) return rights;
    const { human, has, reviews } = rights.data;
    return ok({
      requireReview: reviewRequired(caller.organizationId),
      canReview: reviews,
      canManage: human && has("organization.settings"),
    });
  });

export const updateSettings = (
  caller: KnowledgeCaller & SessionCaller,
  { requireReview }: KnowledgeSettingsInput,
): Result<KnowledgeCapabilities> =>
  reading(() => {
    if (!requireReview && reviewRequired(caller.organizationId)) {
      const unlocked = requireUnlock(caller);
      if (unlocked.error) return unlocked;
    }
    saveReviewRequired(caller.organizationId, requireReview, caller.userId);
    return describeCapabilities(caller);
  });
