import { beforeAll, describe, expect, test } from "bun:test";
import type {
  ActivityCallsPage,
  ActivityCallView,
  ActivityMemberView,
  ActivityUsageInput,
  ActivityUsageView,
  Page,
} from "@runelay/shared";
import { db } from "@/db/connection";
import { recordToolCall } from "@/modules/activity/repositories/activity.repository";
import { recordAgentOutput } from "@/modules/activity/repositories/usage.repository";
import { listActivityCalls, listActivityUsage } from "@/modules/activity/services/activity.service";
import { updateSourceOwner, upsertSource } from "@/modules/sources/repositories/source.repository";
import { withQueryFault } from "../../../../test/db-fault-helpers";
import { body, call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { createRole, joinTeam, memberIdOf } from "../../../../test/team-helpers";

interface SeedOptions {
  keyId: string | null;
  userId: string | null;
  source?: string;
  tool?: string;
  ok?: boolean;
  daysAgo?: number;
  organizationId?: string;
}

type Principal = { cookie?: string; bearer?: string };

let owner: TestAccount;
let manager: TestAccount;
let ana: TestAccount;
let bia: TestAccount;
let gone: TestAccount;
let teamKey: { id: string; key: string };
let anaKey: { id: string; key: string };
let ghostKey: { id: string; key: string };
let shiftKey: { id: string; key: string };
let quietKey: { id: string; key: string };
let lentKey: { id: string; key: string };

const seed = ({
  keyId,
  userId,
  source = "linear",
  tool = "search",
  ok = true,
  daysAgo = 0,
  organizationId = owner.organizationId,
}: SeedOptions) => {
  const inserted = recordToolCall({
    organizationId,
    apiKeyId: keyId,
    callerUserId: userId,
    source,
    tool,
    ok,
    durationMs: 1,
  });
  if (inserted.error) throw new Error(inserted.error.message);
  db.query("UPDATE tool_calls SET created_at = ? WHERE id = ?").run(
    new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
    inserted.data.lastInsertRowid,
  );
};

const callsOf = async ({ cookie, bearer }: Principal, query = "") =>
  body<ActivityCallsPage>(await call(`/v1/activity/calls${query}`, { cookie, bearer }));

const usageOf = async ({ cookie, bearer }: Principal, query = "") =>
  body<Page<ActivityUsageView>>(await call(`/v1/activity/usage${query}`, { cookie, bearer }));

const viewOf = ({ userId, email }: TestAccount, name: string): ActivityMemberView => ({
  kind: "member",
  userId,
  name,
  email,
  image: null,
});

const authorsOf = (items: ActivityCallView[]) => Object.fromEntries(items.map(({ tool, member }) => [tool, member]));

beforeAll(async () => {
  owner = await signUp("Members Owner");
  const { data: role } = await createRole(owner, "People lead", ["members.manage"]);
  manager = await joinTeam(owner, "Members Manager", role.id);
  ana = await joinTeam(owner, "Ana");
  bia = await joinTeam(owner, "Bia");
  gone = await joinTeam(owner, "Gone Person");
  teamKey = await createApiKey(owner, "Team agent");
  anaKey = await createApiKey(ana, "Ana agent");
  ghostKey = await createApiKey(owner, "Ghost agent");
  shiftKey = await createApiKey(owner, "Shift agent");
  quietKey = await createApiKey(bia, "Quiet agent");
  lentKey = await createApiKey(ana, "Lent agent");
  const { organizationId } = owner;
  upsertSource(organizationId, { name: "linear", config: { kind: "google", services: ["docs"] } });
  upsertSource(organizationId, { name: "gmail_ana", config: { kind: "google", services: ["gmail"] } });
  updateSourceOwner({ organizationId, name: "gmail_ana" }, ana.userId);
  upsertSource(organizationId, { name: "gmail_bia", config: { kind: "google", services: ["gmail"] } });
  updateSourceOwner({ organizationId, name: "gmail_bia" }, bia.userId);
  seed({ keyId: teamKey.id, userId: ana.userId, tool: "team_ana_one" });
  seed({ keyId: teamKey.id, userId: ana.userId, tool: "team_ana_two", ok: false });
  seed({ keyId: teamKey.id, userId: bia.userId, tool: "team_bia" });
  seed({ keyId: teamKey.id, userId: null, tool: "team_nobody" });
  seed({ keyId: anaKey.id, userId: ana.userId, tool: "ana_now" });
  seed({ keyId: anaKey.id, userId: ana.userId, tool: "ana_before", daysAgo: 8 });
  seed({ keyId: anaKey.id, userId: ana.userId, source: "gmail_ana", tool: "ana_private" });
  seed({ keyId: ghostKey.id, userId: gone.userId, tool: "ghost" });
  seed({ keyId: shiftKey.id, userId: bia.userId, tool: "shift_before", daysAgo: 8 });
  seed({ keyId: shiftKey.id, userId: ana.userId, tool: "shift_now" });
  seed({ keyId: quietKey.id, userId: bia.userId, source: "gmail_bia", tool: "quiet_private" });
  seed({ keyId: lentKey.id, userId: bia.userId, tool: "lent" });
  seed({ keyId: null, userId: null, tool: "nobody" });
  recordAgentOutput({ organizationId, apiKeyId: teamKey.id, userId: ana.userId, chars: 40 });
  recordAgentOutput({ organizationId, apiKeyId: teamKey.id, userId: bia.userId, chars: 80 });
  recordAgentOutput({ organizationId, apiKeyId: quietKey.id, userId: bia.userId, chars: 400 });
  const removed = await call(`/v1/organizations/members/${await memberIdOf(owner, gone)}`, {
    method: "DELETE",
    cookie: owner.cookie,
  });
  expect(removed.status).toBe(200);
});

describe("author of each call", () => {
  test("a manager reads who made each visible call", async () => {
    for (const viewer of [owner, manager]) {
      const { data } = await callsOf(viewer, "?limit=50");
      expect(authorsOf(data.items)).toEqual({
        nobody: null,
        lent: viewOf(bia, "Bia"),
        shift_now: viewOf(ana, "Ana"),
        shift_before: viewOf(bia, "Bia"),
        ghost: { kind: "removed" },
        ana_before: viewOf(ana, "Ana"),
        ana_now: viewOf(ana, "Ana"),
        team_nobody: null,
        team_bia: viewOf(bia, "Bia"),
        team_ana_two: viewOf(ana, "Ana"),
        team_ana_one: viewOf(ana, "Ana"),
      });
      expect(data.total).toBe(11);
    }
  });

  test("a removed author carries no personal data", async () => {
    const { data } = await callsOf(owner, "?query=ghost");
    expect(JSON.stringify(data.items)).not.toContain(gone.userId);
    expect(JSON.stringify(data.items)).not.toContain(gone.email);
    expect(JSON.stringify(data.items)).not.toContain("Gone Person");
  });

  test("a member keeps the shared calls and reads only their own name", async () => {
    const { data } = await callsOf(ana, "?limit=50");
    expect(data.total).toBe(12);
    const members = authorsOf(data.items);
    expect(members.ana_private).toEqual(viewOf(ana, "Ana"));
    expect(members.team_ana_one).toEqual(viewOf(ana, "Ana"));
    for (const tool of ["team_bia", "lent", "ghost", "shift_before"])
      expect(members[tool]).toEqual({ kind: "restricted" });
    for (const tool of ["nobody", "team_nobody"]) expect(members[tool]).toBeNull();
    const text = JSON.stringify(data.items);
    for (const secret of [bia.userId, bia.email, "Bia", gone.userId]) expect(text).not.toContain(secret);
  });

  test("a key reads what its owner reads", async () => {
    const byKey = await callsOf({ bearer: anaKey.key }, "?query=team_");
    expect(authorsOf(byKey.data.items)).toEqual({
      team_nobody: null,
      team_bia: { kind: "restricted" },
      team_ana_two: viewOf(ana, "Ana"),
      team_ana_one: viewOf(ana, "Ana"),
    });
  });

  test("a principal without a user learns only that an author exists", () => {
    const principal = { organizationId: owner.organizationId, viewerId: null, apiKeyId: teamKey.id };
    const listed = listActivityCalls(principal, { cursor: 0, limit: 50 });
    expect(listed.data?.total).toBe(11);
    const kinds = new Set(listed.data?.items.map(({ member }) => member?.kind ?? "unknown"));
    expect([...kinds].sort()).toEqual(["restricted", "unknown"]);
    expect(authorsOf(listed.data?.items ?? [])).toMatchObject({ nobody: null, ghost: { kind: "restricted" } });
  });
});

describe("calls of one person", () => {
  test("filter, count and pages follow the person and keep the visibility rules", async () => {
    const all = await callsOf(owner, `?memberId=${ana.userId}&limit=50`);
    expect(all.data.items.map(({ tool }) => tool)).toEqual([
      "shift_now",
      "ana_now",
      "team_ana_two",
      "team_ana_one",
      "ana_before",
    ]);
    expect(all.data.total).toBe(5);
    const first = await callsOf(manager, `?memberId=${ana.userId}&limit=2`);
    expect(first.data).toMatchObject({ total: 5, nextCursor: 2 });
    expect(first.data.items.map(({ tool }) => tool)).toEqual(["shift_now", "ana_now"]);
    const beyond = await callsOf(manager, `?memberId=${ana.userId}&limit=2&cursor=50`);
    expect(beyond.data).toEqual({ items: [], total: 5, nextCursor: null, stats: null });
    expect((await callsOf(ana, "?source=gmail_ana")).data.total).toBe(1);
  });

  test("combines with agent, connector, status and search", async () => {
    const totalOf = async (query: string) => (await callsOf(owner, `?memberId=${ana.userId}${query}`)).data.total;
    expect(await totalOf(`&keyId=${teamKey.id}`)).toBe(2);
    expect(await totalOf(`&keyId=${teamKey.id}&status=error`)).toBe(1);
    expect(await totalOf("&query=shift")).toBe(1);
    expect(await totalOf("&source=gmail_ana")).toBe(0);
    expect(await totalOf(`&keyId=${ghostKey.id}`)).toBe(0);
    const removed = await callsOf(owner, `?memberId=${gone.userId}`);
    expect(removed.data.items.map(({ tool, member }) => [tool, member])).toEqual([["ghost", { kind: "removed" }]]);
  });

  test("an unknown person gives an empty page to a manager", async () => {
    const { data } = await callsOf(owner, "?memberId=nobody-here");
    expect(data).toMatchObject({ items: [], total: 0, nextCursor: null, stats: { calls: 0, agents: 0 } });
  });

  test("the key owner is not taken for the author", async () => {
    const { data } = await callsOf(owner, `?memberId=${owner.userId}`);
    expect(data.total).toBe(0);
  });

  test("is refused without members.manage, whoever is asked for", async () => {
    const answers: string[] = [];
    for (const memberId of [bia.userId, ana.userId, gone.userId, "nobody-here"]) {
      const response = await call(`/v1/activity/calls?memberId=${memberId}`, { cookie: ana.cookie });
      expect(response.status).toBe(403);
      answers.push(JSON.stringify((await body(response)).error));
    }
    expect(new Set(answers).size).toBe(1);
    expect((await callsOf({ bearer: anaKey.key }, `?memberId=${bia.userId}`)).error?.code).toBe("FORBIDDEN");
    const principal = { organizationId: owner.organizationId, viewerId: null, apiKeyId: teamKey.id };
    expect(listActivityCalls(principal, { cursor: 0, limit: 10, memberId: ana.userId }).error?.code).toBe("FORBIDDEN");
  });

  test("validates the filter and reports storage failures", async () => {
    expect((await callsOf(owner, "?memberId=")).error?.code).toBe("INVALID_INPUT");
    expect((await callsOf(owner, `?memberId=${"x".repeat(201)}`)).error?.code).toBe("INVALID_INPUT");
    const principal = { organizationId: owner.organizationId, viewerId: owner.userId, apiKeyId: null };
    const failing = withQueryFault(
      (sql) => sql.includes("FROM member"),
      () => listActivityCalls(principal, { cursor: 0, limit: 10, memberId: ana.userId }),
    );
    expect(failing.error?.code).toBe("STORAGE_FAILED");
  });
});

describe("member of each agent", () => {
  test("a manager reads one author, several, a removed one and none", async () => {
    const { data } = await usageOf(owner, "?days=7");
    const members = Object.fromEntries(data.items.map(({ name, member }) => [name, member]));
    expect(members).toEqual({
      "Team agent": { kind: "multiple", count: 2, unattributed: true },
      "Ana agent": viewOf(ana, "Ana"),
      "Ghost agent": { kind: "removed" },
      "Shift agent": viewOf(ana, "Ana"),
      "Lent agent": viewOf(bia, "Bia"),
      "Quiet agent": null,
      null: null,
    });
    expect(data.items.find(({ name }) => name === "Quiet agent")).toMatchObject({ calls: 0, estimatedTokens: null });
    expect(JSON.stringify(data.items)).not.toContain(gone.userId);
  });

  test("counts distinct authors and flags the part nobody signed", async () => {
    const lead = await signUp("Mixed Lead");
    const peer = await joinTeam(lead, "Mixed Peer");
    const { organizationId } = lead;
    const pair = await createApiKey(lead, "Pair agent");
    const partial = await createApiKey(lead, "Partial agent");
    const written = await createApiKey(lead, "Written agent");
    for (const userId of [lead.userId, lead.userId, peer.userId]) seed({ keyId: pair.id, userId, organizationId });
    for (const userId of [lead.userId, null]) seed({ keyId: partial.id, userId, organizationId });
    seed({ keyId: written.id, userId: lead.userId, organizationId });
    recordAgentOutput({ organizationId, apiKeyId: written.id, userId: peer.userId, chars: 8 });
    const { data } = await usageOf(lead, "?days=7");
    expect(Object.fromEntries(data.items.map(({ name, member }) => [name, member]))).toEqual({
      "Pair agent": { kind: "multiple", count: 2, unattributed: false },
      "Partial agent": { kind: "multiple", count: 1, unattributed: true },
      "Written agent": { kind: "multiple", count: 2, unattributed: false },
    });
  });

  test("the owner of a private agent reads their own name on it", async () => {
    const { data } = await usageOf(bia, "?days=7");
    expect(Object.fromEntries(data.items.map(({ name, calls, member }) => [name, [calls, member]]))).toEqual({
      "Lent agent": [1, viewOf(bia, "Bia")],
      "Quiet agent": [1, viewOf(bia, "Bia")],
      "Team agent": [1, viewOf(bia, "Bia")],
    });
  });

  test("a member never reads who else used their agent", async () => {
    const { data } = await usageOf(ana, "?days=7");
    const members = Object.fromEntries(data.items.map(({ name, member }) => [name, member]));
    expect(members).toEqual({
      "Ana agent": viewOf(ana, "Ana"),
      "Team agent": viewOf(ana, "Ana"),
      "Shift agent": viewOf(ana, "Ana"),
      "Lent agent": { kind: "restricted" },
    });
    expect(JSON.stringify(data.items)).not.toContain(bia.email);
  });

  test("by member, each row names its own person", async () => {
    const { data } = await usageOf(manager, "?days=7&groupBy=member");
    expect(data.items.map(({ id, calls, member }) => [id, calls, member])).toEqual([
      [ana.userId, 4, viewOf(ana, "Ana")],
      [null, 2, null],
      [bia.userId, 2, viewOf(bia, "Bia")],
      [gone.userId, 1, { kind: "removed" }],
    ]);
  });
});

describe("usage of one person", () => {
  test("calls, change, tokens, count, order and pages follow the person", async () => {
    const { data } = await usageOf(owner, `?days=7&memberId=${ana.userId}`);
    expect(data.total).toBe(3);
    expect(data.items[0]?.name).toBe("Team agent");
    const rows = data.items.map(({ name, calls, errors, changePercent, estimatedTokens, member }) => [
      name,
      { calls, errors, changePercent, estimatedTokens, member },
    ]);
    const member = viewOf(ana, "Ana");
    expect(Object.fromEntries(rows)).toEqual({
      "Team agent": { calls: 2, errors: 1, changePercent: null, estimatedTokens: 10, member },
      "Ana agent": { calls: 1, errors: 0, changePercent: 0, estimatedTokens: null, member },
      "Shift agent": { calls: 1, errors: 0, changePercent: null, estimatedTokens: null, member },
    });
    const everyone = await usageOf(owner, "?days=7&query=shift");
    expect(everyone.data.items[0]).toMatchObject({ name: "Shift agent", calls: 1, changePercent: 0 });
    const byErrors = await usageOf(manager, `?days=7&memberId=${ana.userId}&sort=errors&limit=1`);
    expect(byErrors.data).toMatchObject({ total: 3, nextCursor: 1 });
    expect(byErrors.data.items[0]?.name).toBe("Team agent");
    const beyond = await usageOf(manager, `?days=7&memberId=${ana.userId}&limit=1&cursor=50`);
    expect(beyond.data).toEqual({ items: [], total: 3, nextCursor: null });
    const searched = await usageOf(owner, `?days=7&memberId=${ana.userId}&query=shift`);
    expect(searched.data.items.map(({ name }) => name)).toEqual(["Shift agent"]);
  });

  test("hidden calls and their tokens stay hidden under the filter", async () => {
    const { data } = await usageOf(owner, `?days=7&memberId=${bia.userId}`);
    const rows = data.items.map(({ name, calls, estimatedTokens, member }) => [
      name,
      { calls, estimatedTokens, member },
    ]);
    expect(Object.fromEntries(rows)).toEqual({
      "Lent agent": { calls: 1, estimatedTokens: null, member: viewOf(bia, "Bia") },
      "Team agent": { calls: 1, estimatedTokens: 20, member: viewOf(bia, "Bia") },
      "Quiet agent": { calls: 0, estimatedTokens: null, member: null },
    });
    expect(data.total).toBe(3);
  });

  test("by member gives that person alone, and nobody for an unknown id", async () => {
    const one = await usageOf(owner, `?days=7&groupBy=member&memberId=${bia.userId}`);
    expect(one.data.items.map(({ id, calls, estimatedTokens }) => [id, calls, estimatedTokens])).toEqual([
      [bia.userId, 2, 120],
    ]);
    const removed = await usageOf(owner, `?days=7&groupBy=member&memberId=${gone.userId}`);
    expect(removed.data.items.map(({ id, member }) => [id, member])).toEqual([[gone.userId, { kind: "removed" }]]);
    expect((await usageOf(owner, "?days=7&memberId=nobody-here")).data).toEqual({
      items: [],
      total: 0,
      nextCursor: null,
    });
  });

  test("is refused without members.manage, whoever is asked for", async () => {
    const answers: string[] = [];
    for (const memberId of [bia.userId, ana.userId, "nobody-here"]) {
      const response = await call(`/v1/activity/usage?memberId=${memberId}`, { cookie: ana.cookie });
      expect(response.status).toBe(403);
      answers.push(JSON.stringify((await body(response)).error));
    }
    expect(new Set(answers).size).toBe(1);
    expect((await usageOf({ bearer: anaKey.key }, `?memberId=${ana.userId}`)).error?.code).toBe("FORBIDDEN");
    const principal = { organizationId: owner.organizationId, viewerId: null, apiKeyId: teamKey.id };
    const input: ActivityUsageInput = { cursor: 0, limit: 10, days: 7, groupBy: "agent", sort: "calls" };
    expect(listActivityUsage(principal, { ...input, memberId: ana.userId }).error?.code).toBe("FORBIDDEN");
    const own = listActivityUsage(principal, input);
    expect(own.data?.items.map(({ id, calls, member }) => [id, calls, member])).toEqual([
      [teamKey.id, 4, { kind: "restricted" }],
    ]);
    expect((await usageOf(owner, "?memberId=")).error?.code).toBe("INVALID_INPUT");
  });
});
