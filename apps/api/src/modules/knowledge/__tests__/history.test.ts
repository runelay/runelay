import { afterAll, beforeEach, describe, expect, spyOn, test } from "bun:test";
import type { KnowledgeCounts, KnowledgeEvent, KnowledgeInsights, Page } from "@runelay/shared";
import { db } from "@/db/connection";
import { startKnowledgeMaintenance, sweepKnowledge } from "@/modules/knowledge/services/maintenance.service";
import { withQueryFault } from "../../../../test/db-fault-helpers";
import { resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import {
  addFolder,
  addMemory,
  addSkill,
  agentOf,
  type Caller,
  change,
  decideOn,
  failure,
  propose,
  send,
  submitted,
} from "../../../../test/knowledge-helpers";
import { joinTeam } from "../../../../test/team-helpers";

const DAY_MS = 86_400_000;

let owner: TestAccount;
let member: TestAccount;

const timeline = async (caller: Caller, search = "") =>
  (await send<Page<KnowledgeEvent>>(caller, "GET", `/knowledge/timeline${search}`)).data;

const totalOf = (table: string, where = "1") =>
  db.query<{ total: number }, []>(`SELECT COUNT(*) AS total FROM ${table} WHERE ${where}`).get()?.total;

const age = (days: number, where = "1") =>
  db.query(`UPDATE knowledge_events SET at = ? WHERE ${where}`).run(new Date(Date.now() - days * DAY_MS).toISOString());

beforeEach(async () => {
  resetDatabase();
  owner = await signUp("History Owner");
  member = await joinTeam(owner, "Member");
});

afterAll(resetDatabase);

describe("the history", () => {
  test("tells who did it, by the panel or by an agent, and filters on the server", async () => {
    const folderId = await addFolder(owner, "Team");
    await addMemory(owner, "team-note", { folderId });
    await addMemory(await agentOf(member), "agent-note");
    await addSkill(owner, "team-skill");
    await decideOn(owner, "team-note", { action: "archive", revision: 1 });
    const all = await timeline(owner);
    expect(all.items[0]).toMatchObject({
      event: "decision",
      outcome: "archive",
      slug: "team-note",
      actorName: "History Owner",
      byAgent: false,
    });
    const [written] = (await timeline(member, "?slug=agent-note")).items;
    expect(written).toMatchObject({ event: "created", origin: "agent", byAgent: true, actorId: member.userId });
    expect((await timeline(owner, "?kind=skill")).items.map(({ slug }) => slug)).toEqual(["team-skill"]);
    expect((await timeline(owner, "?scope=memories")).items.every(({ kind }) => kind === "memory")).toBe(true);
    expect((await timeline(owner, `?folderId=${folderId}`)).total).toBe(2);
    expect((await timeline(owner, "?event=decision")).total).toBe(1);
    expect(await timeline(owner, "?limit=1")).toMatchObject({ items: [{ slug: "team-note" }], nextCursor: 1 });
  });

  test("filtering by person takes the permission to manage people", async () => {
    await addMemory(owner, "team-note");
    await addMemory(member, "member-note");
    const mine = await timeline(owner, `?memberIds=${member.userId}`);
    expect(mine.items.map(({ slug }) => slug)).toEqual(["member-note"]);
    expect(await send(member, "GET", `/knowledge/timeline?memberIds=${owner.userId}`)).toMatchObject(
      failure(403, "FORBIDDEN"),
    );
  });

  test("an agent does not receive the ids or photos of people", async () => {
    await addMemory(owner, "team-note");
    expect((await timeline(await agentOf(owner))).items[0]).toMatchObject({ actorId: null, actorImage: null });
  });

  test("a review shows only to who decided it", async () => {
    const proposal = await submitted(member, "new-rule");
    await change(owner, proposal, "reject");
    expect((await timeline(owner, "?event=review")).items).toMatchObject([{ outcome: "rejected", slug: null }]);
    expect((await timeline(member, "?event=review")).total).toBe(0);
    expect(await send(owner, "GET", "/knowledge/timeline?event=review&scope=memories")).toMatchObject(
      failure(400, "INVALID_INPUT"),
    );
  });
});

describe("the numbers", () => {
  test("compares the period with the one before it", async () => {
    await addMemory(owner, "old-note");
    age(9);
    await addMemory(owner, "new-note");
    await addMemory(owner, "own-note", { visibility: "private" });
    await send(owner, "PATCH", "/memories/new-note", { body: "changed" });
    const { data } = await send<KnowledgeInsights>(owner, "GET", "/knowledge/insights?days=7");
    expect(data).toMatchObject({ days: 7, created: 2, edits: 1, library: 3, previous: { created: 1, edits: 0 } });
    expect(data.flow).toHaveLength(7);
    expect(data.flow.at(-1)).toMatchObject({ shared: 1, private: 1, edits: 1 });
    expect(data.highlights).toHaveLength(3);
    expect((await send<KnowledgeInsights>(owner, "GET", "/knowledge/insights?days=30")).data.created).toBe(3);
    expect(await send(owner, "GET", "/knowledge/insights?days=9")).toMatchObject(failure(400, "INVALID_INPUT"));
  });

  test("the counters of the menu stop at one hundred", async () => {
    db.query(
      `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 130)
       INSERT INTO memories (organization_id, slug, name, type, body)
       SELECT ?, 'bulk-' || i, 'Bulk', 'project', 'text' FROM n`,
    ).run(owner.organizationId);
    db.query(
      `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 130)
       INSERT INTO skills (organization_id, slug, name, body) SELECT ?, 'bulk-' || i, 'Bulk', 'text' FROM n`,
    ).run(owner.organizationId);
    db.query(
      `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 130)
       INSERT INTO knowledge_proposals (organization_id, id, author_id, origin, kind, slug, title, body, reason, state,
         created_at, updated_at)
       SELECT ?, printf('%032x', i), ?, 'human', 'memory', 'proposed-' || i, 'T', 'B', 'R', 'pending', '2026-01-01',
         '2026-01-01' FROM n`,
    ).run(owner.organizationId, member.userId);
    expect((await send<KnowledgeCounts>(owner, "GET", "/knowledge/counts")).data).toEqual({
      memories: 100,
      skills: 100,
      pendingProposals: 100,
    });
  });
});

describe("the maintenance", () => {
  test("keeps thirty days in detail, sixty in numbers and drops forgotten drafts", async () => {
    await addMemory(owner, "team-note");
    const proposal = await submitted(member, "new-rule");
    await change(owner, proposal, "reject");
    await propose(member, "forgotten-rule");
    db.query("UPDATE knowledge_proposals SET updated_at = '2026-01-01T00:00:00.000Z'").run();
    age(40);
    expect(sweepKnowledge()).toEqual({ data: false, error: null });
    expect(db.query("SELECT event, actor_id AS actor, origin, compact FROM knowledge_events").all()).toEqual([
      { event: "created", actor: null, origin: "server", compact: 1 },
    ]);
    expect(totalOf("knowledge_proposals", "state = 'draft'")).toBe(0);
    expect(totalOf("knowledge_proposals", "state = 'rejected'")).toBe(1);
    age(61);
    sweepKnowledge();
    expect(totalOf("knowledge_events")).toBe(0);
  });

  test("indexes memories from before the update, in small batches", async () => {
    for (let index = 0; index < 40; index += 1) await addMemory(owner, `note-${index}`);
    db.query("UPDATE knowledge_items SET body_stamp = NULL, title_stamp = NULL").run();
    expect(sweepKnowledge()).toEqual({ data: true, error: null });
    expect(totalOf("knowledge_items", "body_stamp IS NULL")).toBe(8);
    expect(sweepKnowledge()).toEqual({ data: false, error: null });
    expect(totalOf("knowledge_items", "body_stamp IS NULL")).toBe(0);
  });

  test("deletes old reviews and expires full pages without compacting either", () => {
    const now = Date.now();
    const seed = db.query(
      `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ?)
       INSERT INTO knowledge_events (organization_id, event, at, actor_id)
       SELECT ?, ?, ?, ? FROM n`,
    );
    const insert = (count: number, days: number, event: string) =>
      seed.run(count, owner.organizationId, event, new Date(now - days * DAY_MS).toISOString(), owner.userId);
    insert(70, 61, "created");
    insert(65, 41, "review");
    insert(34, 40, "edited");
    insert(3, 30, "review");
    expect(sweepKnowledge(now, 32).data).toBe(true);
    expect(totalOf("knowledge_events", "event = 'created'")).toBe(38);
    expect(totalOf("knowledge_events", "compact = 1")).toBe(0);
    expect(sweepKnowledge(now, 32).data).toBe(true);
    expect(sweepKnowledge(now, 32).data).toBe(false);
    expect(totalOf("knowledge_events", "event = 'created'")).toBe(0);
    expect(totalOf("knowledge_events", "event = 'review'")).toBe(3);
    expect(totalOf("knowledge_events", "event = 'review' AND actor_id IS NOT NULL")).toBe(3);
    expect(totalOf("knowledge_events", "event = 'edited' AND compact = 1 AND actor_id IS NULL")).toBe(34);
  });

  test("runs again later, sooner when there is more to do or after a failure", async () => {
    const timers: { run: () => void; ms: number }[] = [];
    const timeout = spyOn(globalThis, "setTimeout").mockImplementation(((run: () => void, ms: number) => {
      timers.push({ run, ms });
      return { unref: () => {} };
    }) as unknown as typeof setTimeout);
    const log = spyOn(console, "error").mockImplementation(() => {});
    const clock = spyOn(performance, "now").mockReturnValue(0);
    try {
      db.query(
        `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 260)
         INSERT INTO memories (organization_id, slug, name, type, body)
         SELECT ?, 'pending-' || i, 'Pending', 'project', 'text' FROM n`,
      ).run(owner.organizationId);
      age(40);
      const tick = () => timers.shift()?.run();
      let busy = true;
      startKnowledgeMaintenance(() => busy);
      expect(timers[0]?.ms).toBe(2_000);
      clock.mockReturnValueOnce(0).mockReturnValue(10);
      tick();
      expect(totalOf("knowledge_events", "compact = 1")).toBe(96);
      expect(totalOf("knowledge_items", "body_stamp IS NOT NULL")).toBe(12);
      expect(timers[0]?.ms).toBe(500);
      busy = false;
      tick();
      expect(totalOf("knowledge_events", "compact = 1")).toBe(144);
      expect(timers[0]?.ms).toBe(250);
      tick();
      expect(totalOf("knowledge_events", "compact = 1")).toBe(240);
      for (let i = 0; i < 10 && timers[0]?.ms !== 3_600_000; i++) tick();
      expect(totalOf("knowledge_events", "compact = 1")).toBe(260);
      expect(totalOf("knowledge_items", "body_stamp IS NULL")).toBe(0);
      expect(timers).toHaveLength(1);
      expect(timers[0]?.ms).toBe(3_600_000);
      withQueryFault((sql) => sql.startsWith("DELETE FROM knowledge_events"), tick);
      expect(timers[0]?.ms).toBe(60_000);
      expect(log).toHaveBeenCalledTimes(1);
    } finally {
      clock.mockRestore();
      timeout.mockRestore();
      log.mockRestore();
    }
  });
});
