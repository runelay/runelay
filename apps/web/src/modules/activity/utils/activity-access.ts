import type { TeamPermission } from "@runelay/shared";
import type { ActivityCallsFilter } from "@/modules/activity/api/activity-calls.api";
import type { ActivityUsageFilter, MemoryUsageFilter } from "@/modules/activity/api/activity-usage.api";

type Permissions = readonly TeamPermission[];

const seesMembers = (permissions: Permissions) => permissions.includes("members.manage");

export const callsAccessOf = (filter: ActivityCallsFilter, permissions: Permissions = []) => {
  const canSeeMembers = seesMembers(permissions);
  const allowed: ActivityCallsFilter = canSeeMembers ? filter : { ...filter, memberId: undefined };
  return { canSeeMembers, allowed };
};

export const memoryUsageAccessOf = (filter: MemoryUsageFilter, permissions: Permissions = []) => {
  const canSeeMembers = seesMembers(permissions);
  const allowed: MemoryUsageFilter = canSeeMembers ? filter : { ...filter, memberId: undefined };
  return { canSeeMembers, allowed };
};

export const usageAccessOf = (filter: ActivityUsageFilter, permissions: Permissions = []) => {
  const canSeeMembers = seesMembers(permissions);
  const allowed: ActivityUsageFilter = canSeeMembers ? filter : { ...filter, groupBy: "agent", memberId: undefined };
  return { canSeeMembers, allowed };
};
