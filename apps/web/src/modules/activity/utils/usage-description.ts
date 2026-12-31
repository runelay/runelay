import type { UsageSearch } from "@/modules/activity/api/activity-usage.api";

export const usageDescription = ({ view, groupBy }: UsageSearch & { view?: "insights" }) => {
  if (view === "insights") return "knowledge.insightsHint";
  return groupBy === "memory" ? "knowledge.memoryUsageHint" : "activity.usage.description";
};
