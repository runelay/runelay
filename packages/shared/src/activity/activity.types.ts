import type { z } from "zod";
import type { Page } from "../pagination/pagination.types";
import type {
  activityCallsSchema,
  activityRangeSchema,
  activityUsageSchema,
  toolSearchSchema,
} from "./activity.schema";

export type ActivityRangeInput = z.infer<typeof activityRangeSchema>;
export type ToolSearchInput = z.infer<typeof toolSearchSchema>;
export type ActivityCallsInput = z.infer<typeof activityCallsSchema>;
export type ActivityUsageInput = z.infer<typeof activityUsageSchema>;
export type ActivityUsageGroup = ActivityUsageInput["groupBy"];
export type ActivityUsageSort = ActivityUsageInput["sort"];

export type ActivityMemberView =
  | { kind: "member"; userId: string; name: string; email: string; image: string | null }
  | { kind: "removed" }
  | { kind: "restricted" }
  | { kind: "multiple"; count: number; unattributed: boolean };

export interface ActivityCallView {
  id: number;
  source: string;
  tool: string;
  ok: boolean;
  cached: boolean;
  durationMs: number;
  createdAt: string;
  keyId: string | null;
  keyName: string | null;
  keyRevoked?: boolean;
  errorCode?: string | null;
  member?: ActivityMemberView | null;
}

export interface ActivityCallsStatsView {
  calls: number;
  errors: number;
  errorRate: number;
  averageMs: number | null;
  agents: number;
  lastCallAt: string | null;
}

export interface ActivityCallsPage extends Page<ActivityCallView> {
  stats: ActivityCallsStatsView | null;
}

export interface DailyCallsView {
  day: string;
  calls: number;
  context: number;
  errors: number;
}

export interface RankedCountView {
  name: string;
  calls: number;
  share: number;
}

export interface RecentUsageView {
  name: string;
  calls: number;
  lastUsedAt: string;
}

export interface SavedMemoriesView {
  total: number;
  daily: { day: string; count: number }[];
}

export interface ActivitySummaryView {
  days: number;
  calls: number;
  errors: number;
  errorRate: number;
  changePercent: number | null;
  averageMs: number | null;
  daily: DailyCallsView[];
  bySource: RankedCountView[];
  topTools: RankedCountView[];
  byKind: RankedCountView[];
  recentSkills: RecentUsageView[];
  recentMemories: RecentUsageView[];
  savedMemories: SavedMemoriesView;
}

export interface ActivityUsageView {
  id: string | null;
  name: string | null;
  image: string | null;
  calls: number;
  errors: number;
  errorRate: number;
  changePercent: number | null;
  estimatedTokens: number | null;
  lastUsedAt: string | null;
  revoked?: boolean;
  member?: ActivityMemberView | null;
}

export interface ToolView {
  name: string;
  description: string;
  inputSchema?: Record<string, unknown>;
}
