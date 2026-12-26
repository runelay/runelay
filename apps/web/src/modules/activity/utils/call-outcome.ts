import type { MessageKey } from "@/lib/i18n";
import { REFUSAL_OUTCOMES } from "@/modules/activity/constants/call-outcome.constants";
import type { CallOutcome } from "@/modules/activity/types/activity.types";

interface Outcome {
  ok: boolean;
  cached?: boolean;
  errorCode?: string | null;
}

export const callOutcomeOf = ({ ok, cached = false, errorCode }: Outcome): CallOutcome => {
  if (ok) return cached ? "cached" : "ok";
  return REFUSAL_OUTCOMES[errorCode ?? ""] ?? "failed";
};

export const outcomeHintOf = (outcome: CallOutcome, errorCode?: string | null): MessageKey | null => {
  if (outcome === "ok") return null;
  if (outcome !== "failed") return `activity.detail.outcomeHint.${outcome}`;
  return errorCode ? "activity.detail.outcomeHint.failed" : "activity.detail.outcomeHint.unknown";
};
