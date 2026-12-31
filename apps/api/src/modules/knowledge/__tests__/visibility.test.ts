import { beforeAll, expect, test } from "bun:test";
import type {
  AssistResponse,
  KnowledgeConflict,
  KnowledgeCounts,
  KnowledgeEdge,
  KnowledgeEvent,
  KnowledgeInsights,
  KnowledgeProposalSummary,
  Page,
} from "@runelay/shared";
import { resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import {
  addFolder,
  addMemory,
  addSkill,
  agentOf,
  type Caller,
  decideOn,
  failure,
  itemOf,
  send,
  submitted,
} from "../../../../test/knowledge-helpers";
import { createRole, joinTeam } from "../../../../test/team-helpers";

let owner: TestAccount;
let member: TestAccount;
let insider: TestAccount;
let stranger: TestAccount;
let folderId: string;

const slugsSeenBy = async (caller: Caller) => {
  const timeline = await send<Page<KnowledgeEvent>>(caller, "GET", "/knowledge/timeline?limit=100");
  return new Set(timeline.data.items.map(({ slug }) => slug));
};

const conflictsOf = async (caller: Caller, search = "") =>
  (await send<Page<KnowledgeConflict>>(caller, "GET", `/knowledge/conflicts${search}`)).data;

beforeAll(async () => {
  resetDatabase();
  owner = await signUp("Visibility Owner");
  stranger = await signUp("Stranger");
  const role = await createRole(owner, "Finance", ["memories.write", "knowledge.review"]);
  member = await joinTeam(owner, "Member");
  insider = await joinTeam(owner, "Insider", role.data.id);
  folderId = await addFolder(owner, "Finance");
  const closed = await send(owner, "PATCH", `/memory-folders/${folderId}/access`, { roleIds: [role.data.id] });
  expect(closed.status).toBe(200);
  await addMemory(owner, "shared-note");
  await addMemory(owner, "secret-budget", { name: "Budget", body: "Always ship the budget on friday", folderId });
  await addMemory(owner, "secret-budget-old", { name: "Budget", body: "Never ship the budget on friday", folderId });
  await addMemory(member, "member-diary", { visibility: "private" });
  await addSkill(owner, "shared-skill");
  await addSkill(member, "member-skill", { visibility: "private" });
});

test("reads one item only inside the organization, for its owner and for a role that opens the folder", async () => {
  expect(await send(owner, "GET", "/knowledge/items/memory/shared-note")).toMatchObject({ status: 200 });
  expect(await send(insider, "GET", "/knowledge/items/memory/secret-budget")).toMatchObject({ status: 200 });
  expect(await send(member, "GET", "/knowledge/items/memory/member-diary")).toMatchObject({ status: 200 });
  for (const [caller, path] of [
    [stranger, "memory/shared-note"],
    [stranger, "skill/shared-skill"],
    [member, "memory/secret-budget"],
    [owner, "memory/member-diary"],
    [owner, "skill/member-skill"],
    [owner, "folder/shared-note"],
  ] as const) {
    expect(await send(caller, "GET", `/knowledge/items/${path}`)).toMatchObject(failure(404, "NOT_FOUND"));
  }
});

test("an agent sees what its person sees, and a disabled skill only shows to people", async () => {
  const agent = await agentOf(member);
  expect((await send(agent, "GET", "/knowledge/items/memory/member-diary")).status).toBe(200);
  expect((await send(agent, "GET", "/knowledge/items/memory/secret-budget")).status).toBe(404);
  expect((await send(agent, "GET", "/knowledge/items/skill/member-skill")).status).toBe(200);
  await send(member, "PATCH", "/skills/member-skill", { enabled: false });
  expect((await send(agent, "GET", "/knowledge/items/skill/member-skill")).status).toBe(404);
  expect((await send(member, "GET", "/knowledge/items/skill/member-skill")).status).toBe(200);
});

test("counts only what the person can open", async () => {
  const countsOf = async (caller: Caller) => (await send<KnowledgeCounts>(caller, "GET", "/knowledge/counts")).data;
  expect(await countsOf(owner)).toEqual({ memories: 3, skills: 1, pendingProposals: 0 });
  expect(await countsOf(member)).toEqual({ memories: 2, skills: 2, pendingProposals: 0 });
  expect(await countsOf(insider)).toEqual({ memories: 3, skills: 1, pendingProposals: 0 });
  expect(await countsOf(stranger)).toEqual({ memories: 0, skills: 0, pendingProposals: 0 });
  expect(await send(await agentOf(owner), "GET", "/knowledge/counts")).toMatchObject(failure(403, "FORBIDDEN"));
});

test("the history and its numbers follow the same visibility", async () => {
  expect(await slugsSeenBy(insider)).toContain("secret-budget");
  const seen = await slugsSeenBy(member);
  expect(seen).toContain("member-diary");
  expect(seen).not.toContain("secret-budget");
  expect(await slugsSeenBy(owner)).not.toContain("member-diary");
  expect(await slugsSeenBy(stranger)).toEqual(new Set());
  const insights = async (caller: Caller) => (await send<KnowledgeInsights>(caller, "GET", "/knowledge/insights")).data;
  expect(await insights(member)).toMatchObject({ created: 2, library: 2, singleOwnerSkills: null });
  expect(await insights(insider)).toMatchObject({ created: 3, library: 3 });
  expect(await insights(stranger)).toMatchObject({ created: 0, library: 0, highlights: [] });
});

test("searching the history does not reveal a hidden name", async () => {
  const search = async (caller: Caller) =>
    (await send<Page<KnowledgeEvent>>(caller, "GET", "/knowledge/timeline?q=budget")).data.total;
  expect(await search(insider)).toBe(2);
  expect(await search(member)).toBe(0);
  expect((await send<Page<KnowledgeEvent>>(member, "GET", `/knowledge/timeline?folderId=${folderId}`)).data.total).toBe(
    0,
  );
});

test("conflicts and the links between memories hide both sides together", async () => {
  expect((await conflictsOf(insider)).total).toBe(1);
  expect((await conflictsOf(member)).total).toBe(0);
  expect((await conflictsOf(stranger)).total).toBe(0);
  const [conflict] = (await conflictsOf(insider)).items;
  const [itemId, otherId] = [conflict?.item.id, conflict?.other.id];
  expect(await send(member, "GET", `/knowledge/conflicts/pair?itemId=${itemId}&otherId=${otherId}`)).toMatchObject(
    failure(404, "NOT_FOUND"),
  );
  const dismissal = { itemId, revision: 1, targetId: otherId, targetRevision: 1 };
  expect(await send(member, "POST", "/knowledge/conflicts/dismiss", dismissal)).toMatchObject(
    failure(404, "NOT_FOUND"),
  );
  const resolution = { keepId: itemId, keepRevision: 1, dropId: otherId, dropRevision: 1 };
  expect(await send(member, "POST", "/knowledge/conflicts/resolve", resolution)).toMatchObject(
    failure(404, "NOT_FOUND"),
  );
  expect(
    (
      await decideOn(owner, "secret-budget-old", {
        action: "supersede",
        revision: 1,
        target: "secret-budget",
        targetRevision: 1,
      })
    ).status,
  ).toBe(200);
  const network = async (caller: Caller) =>
    (await send<Page<KnowledgeEdge>>(caller, "GET", "/knowledge/network")).data.total;
  expect(await network(insider)).toBe(1);
  expect(await network(member)).toBe(0);
});

test("a decision cannot reach or point to a hidden memory", async () => {
  expect(await decideOn(member, "secret-budget", { action: "archive", revision: 1 })).toMatchObject(
    failure(404, "NOT_FOUND"),
  );
  const { revision } = await itemOf(member, "shared-note");
  expect(
    await decideOn(member, "shared-note", {
      action: "supersede",
      revision,
      target: "secret-budget",
      targetRevision: 1,
    }),
  ).toMatchObject(failure(404, "NOT_FOUND"));
  const targets = await send<Page<unknown>>(member, "GET", "/memories/shared-note/decision-targets?action=supersede");
  expect(targets.data.total).toBe(0);
});

test("the answer with its source never quotes a hidden memory", async () => {
  const ask = async (caller: Caller) =>
    (await send<AssistResponse>(caller, "POST", "/context/assist", { intent: "ship the budget on friday" })).data;
  expect((await ask(insider)).items.map(({ slug }) => slug)).toContain("secret-budget");
  expect(await ask(member)).toEqual({ status: "no_match", items: [], excerptChars: 0 });
  expect(await ask(stranger)).toEqual({ status: "no_match", items: [], excerptChars: 0 });
});

test("a proposal for a closed folder stays with who opens the folder", async () => {
  const proposal = await submitted(owner, "finance-plan", { folderId });
  const listed = async (caller: Caller) =>
    (await send<Page<KnowledgeProposalSummary>>(caller, "GET", "/knowledge/proposals")).data.items.map(({ id }) => id);
  expect(await listed(insider)).toEqual([proposal.id]);
  expect(await listed(member)).toEqual([]);
  expect(await listed(stranger)).toEqual([]);
  expect(await send(stranger, "GET", `/knowledge/proposals/${proposal.id}`)).toMatchObject(failure(404, "NOT_FOUND"));
  expect(await send(member, "GET", `/knowledge/proposals/${proposal.id}`)).toMatchObject(failure(404, "NOT_FOUND"));
});

test("a memory that changed audience stops showing its older history to the new one", async () => {
  await addMemory(owner, "moving-note", { visibility: "private", body: "first private text" });
  await send(owner, "PATCH", "/memories/moving-note", { body: "second private text" });
  await send(owner, "PATCH", "/memories/moving-note", { visibility: "shared" });
  const versions = await send<{ body: string }[]>(member, "GET", "/memories/moving-note/versions");
  expect(JSON.stringify(versions.data)).not.toContain("private text");
  const timeline = await send<Page<KnowledgeEvent>>(member, "GET", "/knowledge/timeline?slug=moving-note");
  expect(timeline.data.items.map(({ event }) => event)).toEqual(["edited"]);
});

test("the older history only hides from people who could not read it before the move", async () => {
  const opened = await addFolder(owner, "Opened");
  const other = await addFolder(owner, "Other opened");
  const nested = await addFolder(owner, "Finance nested", { parentId: folderId });
  const versionsOf = async (caller: Caller, slug: string) =>
    (await send<{ body: string }[]>(caller, "GET", `/memories/${slug}/versions`)).data.map(({ body }) => body);
  const move = async (slug: string, target: string | null) =>
    expect((await send(owner, "PATCH", `/memories/${slug}`, { folderId: target })).status).toBe(200);
  const rewritten = async (slug: string, startsIn: string) => {
    await addMemory(owner, slug, { body: "first text", folderId: startsIn });
    await send(owner, "PATCH", `/memories/${slug}`, { body: "second text" });
  };

  await rewritten("open-to-open", opened);
  await move("open-to-open", other);
  expect(await versionsOf(member, "open-to-open")).toEqual(["second text", "first text"]);

  await rewritten("open-to-closed", opened);
  await move("open-to-closed", folderId);
  expect(await versionsOf(insider, "open-to-closed")).toEqual(["second text", "first text"]);

  for (const [slug, startsIn] of [
    ["closed-to-open", folderId],
    ["nested-to-open", nested],
  ] as const) {
    await rewritten(slug, startsIn);
    expect(await versionsOf(insider, slug)).toEqual(["first text"]);
    await move(slug, opened);
    expect(await versionsOf(member, slug)).toEqual([]);
    await move(slug, other);
    expect(await versionsOf(member, slug)).toEqual(["second text"]);
  }

  await rewritten("open-deleted", opened);
  expect((await send(owner, "DELETE", `/memory-folders/${opened}`)).status).toBe(200);
  expect(await versionsOf(member, "open-deleted")).toEqual(["first text"]);
});
