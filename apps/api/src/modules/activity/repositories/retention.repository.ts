import { attemptSync } from "@runelay/shared";
import { db } from "@/db/connection";
import { DAY_MS, ONBOARDING_CALL } from "@/modules/activity/constants/activity.constants";

export interface HistoryPolicy {
  organizationId: string;
  table: "tool_calls" | "audit_events";
  days: number;
}

interface RemovedCall {
  day: string;
  userId: string | null;
}

export const MAX_HISTORY_BATCH = 128;

const deleteOldest = (table: HistoryPolicy["table"]) =>
  `DELETE FROM ${table} NOT INDEXED WHERE organization_id = ?1 AND id IN (
     SELECT id FROM ${table} WHERE organization_id = ?1 AND created_at < ?2
     ORDER BY created_at, id LIMIT ?3
   )`;

export const DELETE_HISTORY_SQL = {
  audit_events: deleteOldest("audit_events"),
  tool_calls: `${deleteOldest("tool_calls")}
    RETURNING substr(created_at, 1, 10) AS day, CASE WHEN ${ONBOARDING_CALL} THEN caller_user_id END AS userId`,
};

const removeCalls = db.transaction((organizationId: string, cutoff: string, limit: number) => {
  const rows = db
    .query<RemovedCall, [string, string, number]>(DELETE_HISTORY_SQL.tool_calls)
    .all(organizationId, cutoff, limit);
  if (!rows.length) return 0;
  const users = new Set<string>();
  let lastDay = "";
  for (const { userId, day } of rows) {
    if (userId !== null) users.add(userId);
    if (day > lastDay) lastDay = day;
  }
  if (users.size) {
    db.query(
      `INSERT INTO activity_agent_progress (organization_id, user_id)
       SELECT ?, value FROM json_each(?) WHERE true ON CONFLICT (organization_id, user_id) DO NOTHING`,
    ).run(organizationId, JSON.stringify([...users]));
  }
  db.query(
    `INSERT INTO activity_history_bounds (organization_id, last_removed_day) VALUES (?, ?)
     ON CONFLICT (organization_id) DO UPDATE SET last_removed_day = excluded.last_removed_day
     WHERE excluded.last_removed_day > activity_history_bounds.last_removed_day`,
  ).run(organizationId, lastDay);
  return rows.length;
});

export const pruneHistoryBatch = ({ organizationId, table, days }: HistoryPolicy, limit: number, now = Date.now()) =>
  attemptSync(() => {
    if (!Number.isInteger(days) || days < 1 || !Number.isInteger(limit) || limit < 1 || limit > MAX_HISTORY_BATCH)
      return 0;
    const cutoff = new Date(now - days * DAY_MS).toISOString();
    if (table === "tool_calls") return removeCalls(organizationId, cutoff, limit);
    return db.query(DELETE_HISTORY_SQL.audit_events).run(organizationId, cutoff, limit).changes;
  }, "STORAGE_FAILED");
