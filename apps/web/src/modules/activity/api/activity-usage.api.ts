import type { ActivityUsageGroup, ActivityUsageSort, ActivityUsageView, Page } from "@runelay/shared";
import { infiniteQueryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { UsageDays } from "@/modules/activity/constants/usage.constants";
import type { TimelineEvent } from "@/modules/knowledge/timeline-search";
import { searchOf } from "./activity-calls.api";

export interface ActivityUsageFilter {
  days: UsageDays;
  groupBy: ActivityUsageGroup;
  sort: ActivityUsageSort;
  memberId?: string;
  query?: string;
}

export interface MemoryUsageFilter extends Pick<ActivityUsageFilter, "memberId" | "query"> {
  days: 7 | 30;
  groupBy: "memory";
  event?: TimelineEvent;
  folder?: string;
  memory?: string;
}

export type UsageSearch = Partial<Omit<ActivityUsageFilter, "groupBy">> &
  Partial<Omit<MemoryUsageFilter, "groupBy" | "days">> & { groupBy?: ActivityUsageGroup | "memory" };

export const usageFilterOf = ({ days, groupBy, sort, memberId, query }: UsageSearch): ActivityUsageFilter => ({
  days: days ?? 30,
  groupBy: groupBy && groupBy !== "memory" ? groupBy : "agent",
  sort: sort ?? "calls",
  memberId,
  query,
});

export const memoryUsageFilterOf = ({
  days,
  memberId,
  query,
  event,
  folder,
  memory,
}: UsageSearch): MemoryUsageFilter => ({
  groupBy: "memory",
  days: days === 7 ? 7 : 30,
  memberId,
  query,
  event,
  folder,
  memory,
});

export const activityUsageQuery = (filter: ActivityUsageFilter) =>
  infiniteQueryOptions({
    queryKey: ["activity", "usage", filter],
    queryFn: ({ pageParam }) => api.get<Page<ActivityUsageView>>(`/activity/usage?${searchOf(filter, pageParam)}`),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextCursor,
  });
