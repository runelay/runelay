import type { ActivityUsageGroup } from "@runelay/shared";

export const USAGE_RANGES = [7, 30, 90] as const;

const ROW = "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.7fr)] items-center gap-x-3 gap-y-1.5 @2xl:gap-y-0";

export const USAGE_GRID: Record<ActivityUsageGroup, string> = {
  agent: `${ROW} @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_6.5rem_4.5rem_5.5rem_6rem]`,
  member: `${ROW} @2xl:grid-cols-[minmax(0,1fr)_6.5rem_4.5rem_5.5rem_6rem]`,
};
