import type { ActivitySummaryView } from "@runelay/shared";
import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { loadWithTimeout } from "@/lib/load-with-timeout";

export const activitySummaryQuery = (days: number) =>
  queryOptions({
    queryKey: ["activity", "summary", days],
    networkMode: "always",
    queryFn: () => loadWithTimeout((signal) => api.get<ActivitySummaryView>(`/activity/summary?days=${days}`, signal)),
  });
