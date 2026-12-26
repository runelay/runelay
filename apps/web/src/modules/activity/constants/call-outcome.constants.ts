import type { MessageKey } from "@/lib/i18n";
import type { CallOutcome } from "@/modules/activity/types/activity.types";

export const CALL_OUTCOMES = ["ok", "cached", "failed", "forbidden", "approval"] as const;

export const REFUSAL_OUTCOMES: Partial<Record<string, CallOutcome>> = {
  FORBIDDEN: "forbidden",
  APPROVAL_REQUIRED: "approval",
};

export const OUTCOME_BADGE: Record<CallOutcome, MessageKey | null> = {
  ok: null,
  cached: null,
  failed: "activity.list.failed",
  forbidden: "activity.list.refused",
  approval: "activity.list.approval",
};
