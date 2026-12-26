import {
  type ActivityCallsInput,
  type ActivityCallsPage,
  type ActivityUsageInput,
  type ActivityUsageView,
  fail,
  type OnboardingView,
  ok,
  type Page,
  type Result,
} from "@runelay/shared";
import { ONBOARDING_STEPS } from "@/modules/activity/constants/activity.constants";
import {
  findOnboardingProgress,
  listActivityCalls as listCallRows,
  summarizeCalls,
} from "@/modules/activity/repositories/activity.repository";
import { listUsageRows } from "@/modules/activity/repositories/usage.repository";
import type { ActivityPrincipal } from "@/modules/activity/types/activity.types";
import { ROLE_FORBIDDEN_MESSAGE } from "@/modules/organizations/constants/role.constants";
import { can } from "@/modules/organizations/services/permission.service";

export { summarizeActivity } from "@/modules/activity/repositories/activity.repository";

const seesEveryoneFor = (
  { organizationId, viewerId }: ActivityPrincipal,
  memberId: string | undefined,
): Result<boolean> => {
  const seesEveryone = can(organizationId, viewerId, "members.manage");
  if (seesEveryone.error) return seesEveryone;
  if (memberId && !seesEveryone.data) return fail("FORBIDDEN", ROLE_FORBIDDEN_MESSAGE);
  return seesEveryone;
};

export const listActivityCalls = (
  principal: ActivityPrincipal,
  input: ActivityCallsInput,
): Result<ActivityCallsPage> => {
  const { organizationId, viewerId } = principal;
  const seesEveryone = seesEveryoneFor(principal, input.memberId);
  if (seesEveryone.error) return seesEveryone;
  const page = listCallRows(organizationId, input, viewerId, seesEveryone.data);
  if (page.error) return page;
  if (input.cursor > 0) return ok({ ...page.data, stats: null });
  const stats = summarizeCalls(organizationId, input, viewerId);
  if (stats.error) return stats;
  return ok({ ...page.data, stats: stats.data });
};

export const listActivityUsage = (
  principal: ActivityPrincipal,
  input: ActivityUsageInput,
): Result<Page<ActivityUsageView>> => {
  const seesEveryone = seesEveryoneFor(principal, input.memberId);
  if (seesEveryone.error) return seesEveryone;
  return listUsageRows({ ...principal, seesEveryone: seesEveryone.data }, input);
};

export const describeOnboarding = (organizationId: string, viewerId: string | null = null): Result<OnboardingView> => {
  const progress = findOnboardingProgress(organizationId, viewerId);
  if (progress.error) return progress;
  const steps = ONBOARDING_STEPS.map((step) => ({ ...step, done: progress.data?.[step.id] === 1 }));
  return ok({ steps, completed: progress.data?.completed ?? 0, total: steps.length });
};
