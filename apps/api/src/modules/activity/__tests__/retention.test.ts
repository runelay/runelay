import { Database } from "bun:sqlite";
import { expect, spyOn, test } from "bun:test";
import { env } from "@/config/env";
import { db } from "@/db/connection";
import { AUDIT_RETENTION_INDEX, MIGRATIONS } from "@/db/schema";
import { DAY_MS } from "@/modules/activity/constants/activity.constants";
import { findOnboardingProgress, summarizeActivity } from "@/modules/activity/repositories/activity.repository";
import {
  DELETE_HISTORY_SQL,
  type HistoryPolicy,
  MAX_HISTORY_BATCH,
  pruneHistoryBatch,
} from "@/modules/activity/repositories/retention.repository";
import { listUsageRows } from "@/modules/activity/repositories/usage.repository";
import { startHistoryRetention } from "@/modules/activity/services/retention.service";
import { deleteOrganizationRows } from "@/modules/auth/repositories/membership.repository";
import { withQueryFault } from "../../../../test/db-fault-helpers";

const now = Date.now();
const ago = (days: number) => new Date(now - days * DAY_MS).toISOString();
const calls = (organizationId: string, days = 30): HistoryPolicy => ({ organizationId, table: "tool_calls", days });

const seed = (
  organizationId: string,
  days: number,
  caller: string | null = "owner",
  { tool = "search_context", ok = 1, shared = false, owner = null as string | null } = {},
) =>
  db
    .query(
      `INSERT INTO tool_calls (organization_id, created_at, caller_user_id, source, tool, ok, shared_kind, private_owner_id, duration_ms)
       VALUES (?, ?, ?, 'runelay', ?, ?, ?, ?, 1)`,
    )
    .run(organizationId, ago(days), caller, tool, ok, shared ? "skill" : null, owner);

const audit = (organizationId: string, days: number) =>
  db
    .query(
      "INSERT INTO audit_events (organization_id, created_at, method, path, status) VALUES (?, ?, 'GET', '/v1/me', 200)",
    )
    .run(organizationId, ago(days));

const remaining = (organizationId: string, table: HistoryPolicy["table"] = "tool_calls") =>
  db.query(`SELECT id FROM ${table} WHERE organization_id = ? ORDER BY id`).all(organizationId);

test("both tables use a covering range search and primary key deletes without sorting", () => {
  const store = new Database(":memory:");
  try {
    for (const sql of MIGRATIONS) store.run(sql);
    store.run(AUDIT_RETENTION_INDEX);
    for (const [table, sql] of Object.entries(DELETE_HISTORY_SQL)) {
      const statement = store.prepare<{ detail: string }, [string, string, number]>(`EXPLAIN QUERY PLAN ${sql}`);
      const plan = statement
        .all("org", ago(30), 8)
        .map(({ detail }) => detail)
        .join("\n");
      statement.finalize();
      expect(plan).toContain(`USING COVERING INDEX ${table}_organization_created (organization_id=? AND created_at<?)`);
      expect(plan).toContain("USING INTEGER PRIMARY KEY (rowid=?)");
      expect(plan).not.toMatch(/SCAN |TEMP B-TREE/);
    }
  } finally {
    store.close();
  }
});

test("oldest first, then exact id, strictly before the cutoff and scoped to one table and organization", () => {
  const org = crypto.randomUUID();
  const other = crypto.randomUUID();
  const recent = seed(org, 30);
  seed(other, 90);
  seed(org, 60);
  const tied = seed(org, 60);
  seed(org, 90);
  audit(org, 60);
  audit(other, 60);
  const boundary = audit(org, 45);
  for (const limit of [-1, 0, MAX_HISTORY_BATCH + 1]) expect(pruneHistoryBatch(calls(org), limit, now).data).toBe(0);
  expect(pruneHistoryBatch(calls(org, 0), 1, now).data).toBe(0);
  expect(pruneHistoryBatch(calls(org), 2, now).data).toBe(2);
  expect(remaining(org)).toEqual([{ id: recent.lastInsertRowid }, { id: tied.lastInsertRowid }]);
  expect(remaining(org, "audit_events")).toHaveLength(2);
  expect(pruneHistoryBatch({ organizationId: org, table: "audit_events", days: 45 }, 2, now).data).toBe(1);
  expect(remaining(org, "audit_events")).toEqual([{ id: boundary.lastInsertRowid }]);
  expect(pruneHistoryBatch(calls(org), 2, now).data).toBe(1);
  expect(pruneHistoryBatch(calls(org), 2, now).data).toBe(0);
  expect(remaining(other)).toHaveLength(1);
  expect(remaining(other, "audit_events")).toHaveLength(1);
});

test("only eligible calls preserve the agent step per user and organization, atomically", () => {
  const org = crypto.randomUUID();
  const other = crypto.randomUUID();
  seed(org, 60);
  seed(org, 50);
  seed(org, 60, "reader", { tool: "read_secret:x" });
  seed(org, 60, "panel", { tool: "reveal_secret:x" });
  seed(org, 60, "share", { shared: true });
  seed(org, 60, "failed", { ok: 0 });
  seed(org, 60, null);
  const steps = () =>
    ["owner", "reader", "panel", "share", "failed", null].map((user) => findOnboardingProgress(org, user).data?.agent);
  const expected: (0 | 1)[] = [1, 1, 0, 0, 0, 0];
  expect(steps()).toEqual(expected);
  const failed = withQueryFault(
    (sql) => sql.startsWith("INSERT INTO activity_history_bounds"),
    () => pruneHistoryBatch(calls(org), 10, now),
  );
  expect(failed.error?.code).toBe("STORAGE_FAILED");
  expect(remaining(org)).toHaveLength(7);
  const progress = () => db.query("SELECT user_id FROM activity_agent_progress WHERE organization_id = ?").all(org);
  expect(progress()).toEqual([]);
  expect(pruneHistoryBatch(calls(org), 6, now).data).toBe(6);
  expect(pruneHistoryBatch(calls(org), 6, now).data).toBe(1);
  expect(progress()).toHaveLength(2);
  expect(steps()).toEqual(expected);
  expect(findOnboardingProgress(other, "owner").data?.agent).toBe(0);
  expect(deleteOrganizationRows(org).error).toBeNull();
  expect(progress()).toEqual([]);
  expect(db.query("SELECT 1 FROM activity_history_bounds WHERE organization_id = ?").get(org)).toBeNull();
});

test("summary and usage drop only incomplete comparisons even after retention is disabled", () => {
  const org = crypto.randomUUID();
  const other = crypto.randomUUID();
  for (const id of [org, other]) {
    for (const age of [0, 35, 95, 150]) seed(id, age);
    seed(id, 0, "peer", { owner: "peer" });
  }
  const compare = (organizationId: string, days: 30 | 90, changePercent: number | null) => {
    const summary = summarizeActivity(organizationId, days, "owner");
    const expected = { calls: days === 30 ? 1 : 2, changePercent };
    expect(summary.data).toMatchObject(expected);
    for (const groupBy of ["member", "agent"] as const) {
      const usage = listUsageRows(
        { organizationId, viewerId: "owner", apiKeyId: null, seesEveryone: true },
        { groupBy, days, sort: "calls", cursor: 0, limit: 10 },
      );
      expect(usage.data?.items).toHaveLength(1);
      expect(usage.data?.items[0]).toMatchObject(expected);
    }
  };
  compare(org, 90, 0);
  expect(pruneHistoryBatch(calls(org, 120), 8, now).data).toBe(1);
  compare(org, 90, null);
  compare(org, 30, 0);
  compare(other, 90, 0);
});

test("one batch per timer rotates jobs, slows on traffic and backs off after failures", () => {
  const org = crypto.randomUUID();
  const other = crypto.randomUUID();
  for (let i = 0; i < 80; i++) seed(org, 40);
  seed(other, 60);
  audit(org, 40);
  const savedCalls = env.RUNELAY_TOOL_CALL_RETENTION_DAYS;
  const savedAudit = env.RUNELAY_AUDIT_EVENT_RETENTION_DAYS;
  const timers: { run: () => void; ms: number }[] = [];
  const timeout = spyOn(globalThis, "setTimeout").mockImplementation(((run: () => void, ms: number) => {
    timers.push({ run, ms });
    return { unref: () => {} };
  }) as unknown as typeof setTimeout);
  const log = spyOn(console, "error").mockImplementation(() => {});
  const clock = spyOn(performance, "now").mockReturnValue(0);
  try {
    env.RUNELAY_TOOL_CALL_RETENTION_DAYS = new Map();
    env.RUNELAY_AUDIT_EVENT_RETENTION_DAYS = new Map();
    startHistoryRetention(() => false);
    expect(timers).toHaveLength(0);
    env.RUNELAY_TOOL_CALL_RETENTION_DAYS = new Map([
      [org, 30],
      [other, 30],
    ]);
    env.RUNELAY_AUDIT_EVENT_RETENTION_DAYS = new Map([[org, 10]]);
    let busy = true;
    startHistoryRetention(() => busy);
    const tick = () => timers.shift()?.run();
    expect(remaining(org)).toHaveLength(80);
    expect(timers[0]?.ms).toBe(30_000);
    tick();
    expect(remaining(org)).toHaveLength(72);
    expect(remaining(other)).toHaveLength(1);
    expect(timers[0]?.ms).toBe(2_000);
    busy = false;
    withQueryFault((sql) => sql === DELETE_HISTORY_SQL.tool_calls, tick);
    expect(log).toHaveBeenCalledTimes(1);
    expect(remaining(other)).toHaveLength(1);
    tick();
    expect(remaining(org, "audit_events")).toHaveLength(0);
    expect(timers[0]?.ms).toBe(250);
    tick();
    expect(remaining(org)).toHaveLength(64);
    tick();
    expect(remaining(org)).toHaveLength(48);
    clock.mockReturnValueOnce(0).mockReturnValue(20);
    tick();
    expect(remaining(org)).toHaveLength(16);
    expect(timers[0]?.ms).toBe(2_000);
    tick();
    expect(remaining(org)).toHaveLength(0);
    tick();
    tick();
    expect(timers[0]?.ms).toBe(59_980);
    clock.mockReturnValue(60_000);
    tick();
    expect(remaining(other)).toHaveLength(0);
    expect(timers).toHaveLength(1);
  } finally {
    clock.mockRestore();
    log.mockRestore();
    timeout.mockRestore();
    env.RUNELAY_TOOL_CALL_RETENTION_DAYS = savedCalls;
    env.RUNELAY_AUDIT_EVENT_RETENTION_DAYS = savedAudit;
  }
});
