import {
  type ActivityCallsInput,
  type ActivityCallsStatsView,
  type ActivityCallView,
  type ActivitySummaryView,
  attemptSync,
  ok,
  type Page,
  type RankedCountView,
  type RecentUsageView,
  type Result,
  type SavedMemoriesView,
} from "@runelay/shared";
import { db } from "@/db/connection";
import {
  DAY_MS,
  KEY_NAMES_BACKFILL_SETTING,
  NOBODY,
  ONBOARDING_CALL,
  PRIVATE_CALL_PREFIXES,
  RANKING_LIMIT,
  RESERVED_SOURCES,
  SAVED_MEMORIES_DAYS,
} from "@/modules/activity/constants/activity.constants";
import type {
  ActivityBucketRow,
  CallRow,
  CallsStatsRow,
  OnboardingRow,
  ToolCallRecord,
  TrackedItem,
} from "@/modules/activity/types/activity.types";
import { withMember } from "@/modules/activity/utils/member-view";
import { inHiddenFolder, memoryVisibleTo, skillVisibleTo } from "@/modules/memory-folders/utils/folder-access";
import { seesSharedItem } from "@/modules/shares/utils/share-access";
import { findSetting, storeSetting } from "@/modules/system/repositories/settings.repository";
import { likePattern } from "@/shared/utils/like-pattern";

const TRACKED_ITEM_SQL: Record<string, string> = {
  [RESERVED_SOURCES.memories]: `SELECT CASE WHEN owner_user_id IS NULL THEN folder_id END AS folderId,
    owner_user_id AS privateOwnerId FROM memories WHERE organization_id = ? AND slug = ?`,
  [RESERVED_SOURCES.skills]: `SELECT CASE WHEN owner_user_id IS NULL THEN folder_id END AS folderId,
    owner_user_id AS privateOwnerId FROM skills
    WHERE organization_id = ? AND slug = ?`,
};

const TRACKED_CONNECTION_SQL = `SELECT NULL AS folderId, owner_user_id AS privateOwnerId FROM sources
  WHERE organization_id = ? AND name = ?`;

export const trackedItemOf = (organizationId: string, source: string, tool: string): TrackedItem | null => {
  if (source === RESERVED_SOURCES.runelay) return null;
  const sql = TRACKED_ITEM_SQL[source];
  const item = attemptSync(
    () =>
      db.query<TrackedItem, [string, string]>(sql ?? TRACKED_CONNECTION_SQL).get(organizationId, sql ? tool : source),
    "STORAGE_FAILED",
  );
  return item.data;
};

export const releasePrivateCalls = (
  organizationId: string,
  source: "memories" | "skills",
  slugs: string[],
  ownerId: string | null,
) =>
  db
    .query(
      `UPDATE tool_calls SET private_owner_id = NULL
       WHERE organization_id = ? AND source = ? AND private_owner_id = ? AND tool IN (SELECT value FROM json_each(?))`,
    )
    .run(organizationId, source, ownerId, JSON.stringify(slugs));

const isPrivateCall = (source: string, tool: string) =>
  source === RESERVED_SOURCES.runelay && PRIVATE_CALL_PREFIXES.some((prefix) => tool.startsWith(prefix));

export const recordToolCall = ({
  organizationId,
  apiKeyId,
  callerUserId,
  source,
  tool,
  itemBefore = null,
  sharedItem,
  ok,
  errorCode = null,
  cached,
  durationMs,
}: ToolCallRecord) =>
  attemptSync(() => {
    const itemNow = trackedItemOf(organizationId, source, tool);
    return db
      .query(
        `INSERT INTO tool_calls (organization_id, api_key_id, caller_user_id, source, tool, ok, cached, duration_ms,
           folder_id, private_owner_id, shared_kind, shared_id, error_code, api_key_name)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13,
           (SELECT name FROM apikey WHERE id = ?2 AND referenceId = ?1))`,
      )
      .run(
        organizationId,
        apiKeyId,
        callerUserId,
        source,
        tool,
        ok ? 1 : 0,
        cached ? 1 : null,
        Math.round(durationMs),
        itemNow?.folderId ?? itemBefore?.folderId ?? null,
        sharedItem?.creatorId ??
          (itemNow ?? itemBefore)?.privateOwnerId ??
          (isPrivateCall(source, tool) ? (callerUserId ?? NOBODY) : null),
        sharedItem?.kind ?? null,
        sharedItem?.id ?? null,
        ok ? null : errorCode,
      );
  }, "STORAGE_FAILED");

export const backfillApiKeyNames = (): Result<number> => {
  const done = findSetting(KEY_NAMES_BACKFILL_SETTING);
  if (done.error) return done;
  if (done.data) return ok(0);
  const filled = attemptSync(
    () =>
      db
        .query(
          `UPDATE tool_calls SET api_key_name = k.name FROM apikey k
           WHERE k.id = tool_calls.api_key_id AND k.referenceId = tool_calls.organization_id
             AND tool_calls.api_key_name IS NULL AND k.name IS NOT NULL`,
        )
        .run().changes,
    "STORAGE_FAILED",
  );
  if (filled.error) return filled;
  const stored = storeSetting(KEY_NAMES_BACKFILL_SETTING, new Date().toISOString());
  return stored.error ? stored : filled;
};

const RESERVED_SQL = Object.values(RESERVED_SOURCES)
  .map((source) => `'${source}'`)
  .join(", ");

const ownedByOther = (table: string, alias: string, column: string, viewer: string) =>
  `EXISTS (SELECT 1 FROM ${table} owned WHERE owned.organization_id = ${alias}.organization_id
     AND owned.${column} = ${alias}.${column === "name" ? "source" : "tool"}
     AND owned.owner_user_id IS NOT NULL AND owned.owner_user_id IS NOT ${viewer})`;

const sharedItemOf = (alias: string) => ({
  kind: `${alias}.shared_kind`,
  id: `${alias}.shared_id`,
  organization: `${alias}.organization_id`,
});

export const hiddenCall = (alias: string, viewer: string) =>
  `((${alias}.private_owner_id IS NOT NULL AND ${alias}.private_owner_id IS NOT ${viewer}
      AND NOT ${seesSharedItem(sharedItemOf(alias), viewer)})
    OR (${alias}.source = '${RESERVED_SOURCES.memories}' AND (${inHiddenFolder(alias, viewer)}
      OR EXISTS (SELECT 1 FROM memories owned WHERE owned.organization_id = ${alias}.organization_id
        AND owned.slug = ${alias}.tool AND NOT ${memoryVisibleTo("owned", viewer)})))
    OR (${alias}.source = '${RESERVED_SOURCES.skills}' AND (${inHiddenFolder(alias, viewer)}
      OR EXISTS (SELECT 1 FROM skills owned WHERE owned.organization_id = ${alias}.organization_id
        AND owned.slug = ${alias}.tool AND NOT ${skillVisibleTo("owned", viewer)})))
    OR (${alias}.source NOT IN (${RESERVED_SQL}) AND ${ownedByOther("sources", alias, "name", viewer)}))`;

const RESERVED_NAMES: string[] = Object.values(RESERVED_SOURCES);

const KIND_OF: Record<string, string> = {
  [RESERVED_SOURCES.skills]: "skills",
  [RESERVED_SOURCES.memories]: "memories",
  [RESERVED_SOURCES.runelay]: "search",
};

const isContext = ({ source }: ActivityBucketRow) => RESERVED_NAMES.includes(source);

const sumOf = (rows: ActivityBucketRow[], field: "calls" | "errors" | "durationMs") =>
  rows.reduce((total, row) => total + row[field], 0);

export const round = (value: number, digits = 0) => {
  const factor = 10 ** digits;
  return (Math.sign(value) * Math.round(Math.abs(value) * factor)) / factor;
};

const byName = (a: { name: string }, b: { name: string }) => (a.name < b.name ? -1 : 1);

const rank = (rows: ActivityBucketRow[], nameOf: (row: ActivityBucketRow) => string): RankedCountView[] => {
  const total = sumOf(rows, "calls");
  return [...Map.groupBy(rows, nameOf)]
    .map(([name, group]) => ({ name, calls: sumOf(group, "calls") }))
    .sort((a, b) => b.calls - a.calls || byName(a, b))
    .slice(0, RANKING_LIMIT)
    .map(({ name, calls }) => ({ name, calls, share: round(calls / total, 4) }));
};

const recentUsage = (rows: ActivityBucketRow[], source: string): RecentUsageView[] =>
  [
    ...Map.groupBy(
      rows.filter((row) => row.source === source),
      ({ tool }) => tool,
    ),
  ]
    .map(([name, group]) => ({
      name,
      calls: sumOf(group, "calls"),
      lastUsedAt:
        group
          .map((row) => row.lastUsedAt)
          .sort()
          .at(-1) ?? "",
    }))
    .sort((a, b) => (a.lastUsedAt === b.lastUsedAt ? byName(a, b) : a.lastUsedAt < b.lastUsedAt ? 1 : -1))
    .slice(0, RANKING_LIMIT);

export const dayBefore = (now: number, days: number) => new Date(now - days * DAY_MS).toISOString().slice(0, 10);

export const activityWindow = (organizationId: string, now: number, days: number) => {
  const start = dayBefore(now, days - 1);
  const previousStart = dayBefore(now, days * 2 - 1);
  const incomplete = db
    .query("SELECT 1 FROM activity_history_bounds WHERE organization_id = ? AND last_removed_day >= ?")
    .get(organizationId, previousStart);
  return { start, previousStart: incomplete ? start : previousStart };
};

const savedMemories = (organizationId: string, viewerId: string | null, now: number): SavedMemoriesView => {
  const start = dayBefore(now, SAVED_MEMORIES_DAYS - 1);
  const rows = db
    .query<{ day: string; count: number }, [string, string | null, string]>(
      `SELECT CASE WHEN m.created_at >= ?3 THEN substr(m.created_at, 1, 10) ELSE '' END AS day, COUNT(*) AS count
       FROM memories m WHERE m.organization_id = ?1 AND ${memoryVisibleTo("m", "?2")} GROUP BY day`,
    )
    .all(organizationId, viewerId, start);
  const byDay = new Map(rows.map(({ day, count }) => [day, count]));
  return {
    total: rows.reduce((total, { count }) => total + count, 0),
    daily: Array.from({ length: SAVED_MEMORIES_DAYS }, (_, index) => {
      const day = dayBefore(now, SAVED_MEMORIES_DAYS - 1 - index);
      return { day, count: byDay.get(day) ?? 0 };
    }),
  };
};

export const summarizeActivity = (
  organizationId: string,
  days: number,
  viewerId: string | null = null,
): Result<ActivitySummaryView> =>
  attemptSync(() => {
    const now = Date.now();
    const { start, previousStart } = activityWindow(organizationId, now, days);
    const rows = db
      .query<ActivityBucketRow, [string, string, string | null]>(
        `WITH buckets AS MATERIALIZED (
           SELECT organization_id, folder_id, private_owner_id, shared_kind, shared_id, substr(created_at, 1, 10) AS day, source, tool,
             COUNT(*) AS calls, SUM(ok = 0) AS errors, SUM(duration_ms) AS durationMs, MAX(created_at) AS lastUsedAt
           FROM tool_calls WHERE organization_id = ?1 AND created_at >= ?2
           GROUP BY day, source, tool, folder_id, private_owner_id, shared_kind, shared_id
         )
         SELECT day, source, tool, calls, errors, durationMs, lastUsedAt FROM buckets
         WHERE NOT ${hiddenCall("buckets", "?3")}`,
      )
      .all(organizationId, previousStart, viewerId);
    const current = rows.filter(({ day }) => day >= start);
    const connectors = current.filter((row) => !isContext(row));
    const calls = sumOf(current, "calls");
    const errors = sumOf(current, "errors");
    const previous = sumOf(rows, "calls") - calls;
    const byDay = Map.groupBy(current, ({ day }) => day);
    return {
      days,
      calls,
      errors,
      errorRate: calls ? round(errors / calls, 4) : 0,
      changePercent: previous ? round(((calls - previous) * 100) / previous, 1) : null,
      averageMs: calls ? round(sumOf(current, "durationMs") / calls) : null,
      daily: Array.from({ length: days }, (_, index) => {
        const day = dayBefore(now, days - 1 - index);
        const group = byDay.get(day) ?? [];
        return {
          day,
          calls: sumOf(group, "calls"),
          context: sumOf(group.filter(isContext), "calls"),
          errors: sumOf(group, "errors"),
        };
      }),
      bySource: rank(connectors, ({ source }) => source),
      topTools: rank(connectors, ({ source, tool }) => `${source}.${tool}`),
      byKind: rank(current, ({ source }) => KIND_OF[source] ?? "connectors"),
      recentSkills: recentUsage(current, RESERVED_SOURCES.skills),
      recentMemories: recentUsage(current, RESERVED_SOURCES.memories),
      savedMemories: savedMemories(organizationId, viewerId, now),
    };
  }, "STORAGE_FAILED");

export const findOnboardingProgress = (
  organizationId: string,
  viewerId: string | null = null,
): Result<OnboardingRow | null> =>
  attemptSync(
    () =>
      db
        .query<OnboardingRow, [string, string | null]>(
          `SELECT source, api_key, agent, source + api_key + agent AS completed FROM (SELECT
             EXISTS (SELECT 1 FROM sources s WHERE s.organization_id = ?1 AND s.enabled = 1 AND s.status = 'ok'
               AND s.tool_count > 0 AND (s.owner_user_id IS NULL OR s.owner_user_id = ?2)) AS source,
             EXISTS (SELECT 1 FROM apikey k JOIN api_key_owners o ON o.key_id = k.id AND o.organization_id = k.referenceId
               WHERE k.referenceId = ?1 AND o.user_id = ?2) AS api_key,
             EXISTS (SELECT 1 FROM activity_agent_progress WHERE organization_id = ?1 AND user_id = ?2
               UNION ALL SELECT 1 FROM tool_calls WHERE organization_id = ?1 AND caller_user_id = ?2 AND ${ONBOARDING_CALL}) AS agent)`,
        )
        .get(organizationId, viewerId),
    "STORAGE_FAILED",
  );

const CALLS_SOURCE = `FROM tool_calls t
  LEFT JOIN apikey k ON k.id = t.api_key_id AND k.referenceId = t.organization_id`;

const CALLS_AUTHOR = `LEFT JOIN member m ON m.userId = t.caller_user_id AND m.organizationId = t.organization_id
  LEFT JOIN "user" u ON u.id = m.userId`;

const CALLS_FILTER = `WHERE t.organization_id = $organizationId
    AND ($keyId IS NULL OR t.api_key_id = $keyId)
    AND ($memberId IS NULL OR t.caller_user_id = $memberId)
    AND ($source IS NULL OR t.source = $source)
    AND ($status IS NULL OR t.ok = $status)
    AND ($query IS NULL OR t.tool LIKE $query ESCAPE '\\' OR t.source LIKE $query ESCAPE '\\')
    AND NOT ${hiddenCall("t", "$viewerId")}`;

const callsParams = (
  organizationId: string,
  { keyId, memberId, source, status, query }: Omit<ActivityCallsInput, "cursor" | "limit">,
  viewerId: string | null,
) => ({
  organizationId,
  viewerId,
  keyId: keyId ?? null,
  memberId: memberId ?? null,
  source: source ?? null,
  status: status === undefined ? null : status === "ok" ? 1 : 0,
  query: query ? likePattern(query) : null,
});

export const summarizeCalls = (
  organizationId: string,
  filter: Omit<ActivityCallsInput, "cursor" | "limit">,
  viewerId: string | null = null,
): Result<ActivityCallsStatsView> => {
  const params = callsParams(organizationId, filter, viewerId);
  const row = attemptSync(
    () =>
      db
        .query<CallsStatsRow, typeof params>(
          `SELECT COUNT(*) AS calls, COALESCE(SUM(t.ok = 0), 0) AS errors, AVG(t.duration_ms) AS averageMs,
             COUNT(DISTINCT t.api_key_id) AS agents, MAX(t.created_at) AS lastCallAt
           FROM tool_calls t ${CALLS_FILTER}`,
        )
        .get(params),
    "STORAGE_FAILED",
  );
  if (row.error) return row;
  const { calls = 0, errors = 0, averageMs = null, agents = 0, lastCallAt = null } = row.data ?? {};
  return ok({
    calls,
    errors,
    errorRate: calls ? round(errors / calls, 4) : 0,
    averageMs: averageMs === null ? null : round(averageMs),
    agents,
    lastCallAt,
  });
};

export const listActivityCalls = (
  organizationId: string,
  { cursor, limit, ...filter }: ActivityCallsInput,
  viewerId: string | null = null,
  seesEveryone = false,
): Result<Page<ActivityCallView>> => {
  const result = attemptSync(() => {
    const params = callsParams(organizationId, filter, viewerId);
    const rows = db
      .query<CallRow, typeof params & { limit: number; cursor: number }>(
        `SELECT t.id, t.source, t.tool, t.ok, t.cached, t.duration_ms AS durationMs, t.created_at AS createdAt,
           t.api_key_id AS keyId, CASE WHEN k.id IS NULL THEN t.api_key_name ELSE k.name END AS keyName,
           (t.api_key_id IS NOT NULL AND k.id IS NULL) AS keyRevoked, t.error_code AS errorCode,
           t.caller_user_id IS NOT NULL AS authors, 0 AS unattributed,
           t.caller_user_id AS authorId, u.name AS authorName, u.email AS authorEmail, u.image AS authorImage
         ${CALLS_SOURCE} ${CALLS_AUTHOR} ${CALLS_FILTER} ORDER BY t.created_at DESC, t.id DESC LIMIT $limit OFFSET $cursor`,
      )
      .all({ ...params, limit, cursor });
    if (rows.length < limit && (cursor === 0 || rows.length > 0)) return { total: cursor + rows.length, rows };
    const total =
      db.query<{ total: number }, typeof params>(`SELECT COUNT(*) AS total ${CALLS_SOURCE} ${CALLS_FILTER}`).get(params)
        ?.total ?? 0;
    return { total, rows };
  }, "STORAGE_FAILED");
  if (result.error) return result;
  const { total, rows } = result.data;
  const next = cursor + rows.length;
  return ok({
    items: rows.map((row) => ({
      ...withMember(row, { viewerId, seesEveryone }),
      ok: row.ok === 1,
      cached: row.cached === 1,
      keyRevoked: row.keyRevoked === 1,
    })),
    total,
    nextCursor: next < total ? next : null,
  });
};
