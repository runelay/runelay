import {
  type KnowledgeCounts,
  type KnowledgeEvent,
  type KnowledgeInsights,
  type KnowledgeTimelineInput,
  ok,
  type Page,
  type Result,
} from "@runelay/shared";
import { COUNT_LIMIT, MEMBER_FILTER_MESSAGE } from "@/modules/knowledge/constants/knowledge.constants";
import { countItems } from "@/modules/knowledge/repositories/count.repository";
import { originOf } from "@/modules/knowledge/repositories/item.repository";
import { countPending, countUnreviewed } from "@/modules/knowledge/repositories/proposal.repository";
import {
  countChanges,
  listDailyFlow,
  listHighlights,
  pageTimeline,
  periodOf,
} from "@/modules/knowledge/repositories/timeline.repository";
import { rightsOf } from "@/modules/knowledge/services/access.service";
import { countSingleOwner } from "@/modules/knowledge/services/responsibility.service";
import type { EventRow, KnowledgeCaller } from "@/modules/knowledge/types/knowledge.types";
import { reading } from "@/modules/knowledge/utils/result";
import { ensurePermission } from "@/modules/organizations/services/permission.service";

const eventView = (caller: KnowledgeCaller, { byAgent, ...event }: EventRow): KnowledgeEvent => ({
  ...event,
  ...(originOf(caller) === "agent" && { actorId: null, actorImage: null }),
  byAgent: byAgent === 1,
});

export const listTimeline = (caller: KnowledgeCaller, input: KnowledgeTimelineInput): Result<Page<KnowledgeEvent>> =>
  reading(() => {
    if (input.memberIds) {
      const allowed = ensurePermission(caller.organizationId, caller.viewerId, "members.manage", MEMBER_FILTER_MESSAGE);
      if (allowed.error) return allowed;
    }
    const page = pageTimeline(caller, input);
    return ok({ ...page, items: page.items.map((row) => eventView(caller, row)) });
  });

export const describeInsights = (caller: KnowledgeCaller, days: number): Result<KnowledgeInsights> =>
  reading(() => {
    const rights = rightsOf(caller);
    if (rights.error) return rights;
    const period = periodOf(days);
    const proposals = rights.data.human ? countUnreviewed(caller, rights.data) : { pending: 0, unreviewed: 0 };
    return ok({
      days,
      from: period.since,
      to: new Date(Date.parse(period.until) - 1).toISOString(),
      ...countChanges(caller, period),
      ...proposals,
      flow: listDailyFlow(caller, days, period),
      library: countItems(caller, "memory"),
      singleOwnerSkills: countSingleOwner(caller),
      previous: countChanges(caller, periodOf(days, days)),
      highlights: listHighlights(caller, period).map((row) => eventView(caller, row)),
    });
  });

export const describeCounts = (caller: KnowledgeCaller): Result<KnowledgeCounts> =>
  reading(() => {
    const rights = rightsOf(caller);
    if (rights.error) return rights;
    return ok({
      memories: countItems(caller, "memory", COUNT_LIMIT),
      skills: countItems(caller, "skill", COUNT_LIMIT),
      pendingProposals: countPending(caller, rights.data),
    });
  });
