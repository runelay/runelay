import { type AuditEventView, attemptSync, type KeyActivityInput, ok, type Page, type Result } from "@runelay/shared";
import { db } from "@/db/connection";
import { hiddenCall } from "@/modules/activity/repositories/activity.repository";
import type { AuditEventRow, AuditRecord } from "@/modules/api-keys/types/audit.types";
import { likePattern } from "@/shared/utils/like-pattern";

const AFTER_VERSION = "substr(a.path, 5)";

const VISIBLE_PATH = `CASE WHEN instr(${AFTER_VERSION}, '/') = 0
    OR EXISTS (SELECT 1 FROM api_key_owners o
      WHERE o.organization_id = a.organization_id AND o.key_id = a.api_key_id AND o.user_id = $viewerId)
    THEN a.path ELSE substr(a.path, 1, 4 + instr(${AFTER_VERSION}, '/')) || '…' END`;

const TIMELINE = `SELECT 'tool-' || t.id AS id, 'tool' AS kind, t.source || '.' || t.tool AS action, t.ok, t.duration_ms AS durationMs,
    NULL AS ip, t.created_at AS createdAt
  FROM tool_calls t WHERE t.organization_id = $organizationId AND t.api_key_id = $keyId
    AND NOT ${hiddenCall("t", "$viewerId")}
  UNION ALL
  SELECT 'http-' || a.id, 'http', a.method || ' ' || ${VISIBLE_PATH}, CASE WHEN a.status < 400 THEN 1 ELSE 0 END, NULL,
    a.ip, a.created_at
  FROM audit_events a WHERE a.organization_id = $organizationId AND a.api_key_id = $keyId`;

const EVENTS = `FROM (${TIMELINE}) WHERE ($kind IS NULL OR kind = $kind) AND ($status IS NULL OR ok = $status)
  AND ($query IS NULL OR action LIKE $query ESCAPE '\\')`;

export const recordAuditEvent = ({ organizationId, apiKeyId, method, path, status, ip }: AuditRecord) =>
  attemptSync(
    () =>
      db
        .query(
          "INSERT INTO audit_events (organization_id, api_key_id, method, path, status, ip) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .run(organizationId, apiKeyId, method, path, status, ip),
    "STORAGE_FAILED",
  );

export const listKeyActivity = (
  organizationId: string,
  keyId: string,
  { cursor, limit, kind, status, query }: KeyActivityInput,
  viewerId: string | null = null,
): Result<Page<AuditEventView>> => {
  const result = attemptSync(() => {
    const params = {
      organizationId,
      keyId,
      viewerId,
      kind: kind ?? null,
      status: status === undefined ? null : status === "ok" ? 1 : 0,
      query: query ? likePattern(query) : null,
    };
    const total =
      db.query<{ total: number }, typeof params>(`SELECT COUNT(*) AS total ${EVENTS}`).get(params)?.total ?? 0;
    const rows = db
      .query<AuditEventRow, typeof params & { limit: number; cursor: number }>(
        `SELECT * ${EVENTS} ORDER BY createdAt DESC, length(id) DESC, id DESC LIMIT $limit OFFSET $cursor`,
      )
      .all({ ...params, limit, cursor });
    return { total, rows };
  }, "STORAGE_FAILED");
  if (result.error) return result;
  const { total, rows } = result.data;
  const next = cursor + rows.length;
  return ok({
    items: rows.map((row) => ({ ...row, ok: row.ok === 1 })),
    total,
    nextCursor: next < total ? next : null,
  });
};
