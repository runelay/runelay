import type { ActivityCallsPage } from "@runelay/shared";
import { infiniteQueryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { ACTIVITY_REFRESH_MS } from "@/modules/activity/constants/activity-filters.constants";

const PAGE_SIZE = 40;

export interface ActivityCallsFilter {
  keyId?: string;
  memberId?: string;
  source?: string;
  status?: "ok" | "error";
  query?: string;
}

export const callsFilterOf = ({
  keyId,
  memberId,
  source,
  status,
  query,
}: ActivityCallsFilter): ActivityCallsFilter => ({ keyId, memberId, source, status, query });

export const searchOf = (filter: object, cursor: number) => {
  const params = new URLSearchParams({ cursor: String(cursor), limit: String(PAGE_SIZE) });
  for (const [key, value] of Object.entries(filter)) if (value) params.set(key, String(value));
  return params.toString();
};

export const activityCallsQuery = (filter: ActivityCallsFilter) =>
  infiniteQueryOptions({
    queryKey: ["activity", "calls", filter],
    queryFn: ({ pageParam }) => api.get<ActivityCallsPage>(`/activity/calls?${searchOf(filter, pageParam)}`),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextCursor,
    refetchInterval: ACTIVITY_REFRESH_MS,
  });
