import type { ActivityCallsFilter } from "@/modules/activity/api/activity-calls.api";
import type { EventKind } from "@/modules/activity/types/activity.types";
import type { KeyActivityFilter } from "@/modules/api-keys/api/api-keys.api";

export const eventFilterOf = (kind: EventKind, { status, query }: ActivityCallsFilter): KeyActivityFilter => ({
  kind: kind === "http" ? kind : undefined,
  status,
  query,
});
