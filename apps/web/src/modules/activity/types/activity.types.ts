import type { ReactNode } from "react";
import type { ActivityCallsFilter } from "@/modules/activity/api/activity-calls.api";
import type { EVENT_KINDS } from "@/modules/activity/constants/activity-filters.constants";
import type { ACTIVITY_GRID } from "@/modules/activity/constants/activity-grid.constants";
import type { CALL_OUTCOMES } from "@/modules/activity/constants/call-outcome.constants";

export type EventKind = (typeof EVENT_KINDS)[number];

export type ActivityKind = "tools" | EventKind;

export type ActivityFiltersChange = Partial<ActivityCallsFilter & { kind: EventKind | undefined }>;

export type ActivityLayout = keyof typeof ACTIVITY_GRID;

export type CallOutcome = (typeof CALL_OUTCOMES)[number];

export type ScopeArea = "calls" | "usage";

export interface ActivityDetailRow {
  label: string;
  value: ReactNode;
  hint?: string;
}
