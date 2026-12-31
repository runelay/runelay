import { ACTIVITY_USAGE_GROUPS, type ActivityUsageGroup } from "@runelay/shared";

export const USAGE_VIEWS = [...ACTIVITY_USAGE_GROUPS, "memory"] as const;

export const USAGE_RANGES = [7, 30, 90] as const;

export type UsageDays = (typeof USAGE_RANGES)[number];

export const MEMORY_USAGE_RANGES: readonly UsageDays[] = [7, 30];

export const CLEARED_MEMORY_FILTERS = { event: undefined, folder: undefined, memory: undefined };

export const MEMORY_USAGE_COLUMNS = ["event", "memory", "author", "when"] as const;

export const MEMORY_USAGE_GRID =
  "flex flex-wrap items-center gap-x-2 gap-y-1 @xl:grid @xl:grid-cols-[minmax(0,10rem)_minmax(0,1.4fr)_minmax(0,1fr)_6.5rem] @xl:gap-x-3";

const ROW = "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.7fr)] items-center gap-x-3 gap-y-1.5 @2xl:gap-y-0";

export const USAGE_GRID: Record<ActivityUsageGroup, string> = {
  agent: `${ROW} @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_6.5rem_4.5rem_5.5rem_6rem]`,
  member: `${ROW} @2xl:grid-cols-[minmax(0,1fr)_6.5rem_4.5rem_5.5rem_6rem]`,
};
