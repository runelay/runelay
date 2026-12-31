import { beforeEach, describe, expect, test } from "bun:test";
import type {
  KnowledgeConflict,
  KnowledgeConflictPair,
  KnowledgeEdge,
  KnowledgeItem,
  MemoryView,
  Page,
} from "@runelay/shared";
import { db } from "@/db/connection";
import { withQueryFaultAsync } from "../../../../test/db-fault-helpers";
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
  requireReview,
  send,
} from "../../../../test/knowledge-helpers";
import { createRole, joinTeam } from "../../../../test/team-helpers";

const DAY_MS = 86_400_000;
const tomorrow = () => new Date(Date.now() + DAY_MS).toISOString();

let owner: TestAccount;
let member: TestAccount;

const conflictsOf = async (caller: Caller, search = "") =>
  (await send<Page<KnowledgeConflict>>(caller, "GET", `/knowledge/conflicts${search}`)).data;

const searchSlugs = async (caller: Caller, query: string) =>
  (await send<{ slug: string }[]>(caller, "GET", `/context/search?query=${query}`)).data.map(({ slug }) => slug);

const resolutionOf = ({ item, other }: KnowledgeConflict) => ({
  keepId: item.id,
  keepRevision: item.revision,
  dropId: other.id,
  dropRevision: other.revision,
});

const firstConflict = async (caller: Caller): Promise<KnowledgeConflict> => {
  const [conflict] = (await conflictsOf(caller)).items;
  if (!conflict) throw new Error("no conflict");
  return conflict;
};

beforeEach(async () => {
  resetDatabase();
  owner = await signUp("Decision Owner");
  member = await joinTeam(owner, "Member");
});

describe("the status of a memory", () => {
  beforeEach(async () => {
    await addMemory(owner, "opening-hours", { body: "opening hours from nine" });
    await addMemory(owner, "opening-hours-new", { body: "opening hours from ten" });
  });

  test("only a person who writes memories decides, with a reason and the revision on screen", async () => {
    const archive = { action: "archive", revision: 1 };
    expect(await decideOn(await agentOf(owner), "opening-hours", archive)).toMatchObject(failure(403, "FORBIDDEN"));
    const role = await createRole(owner, "Skills only", ["skills.write"]);
    const reader = await joinTeam(owner, "Reader", role.data.id);
    expect(await decideOn(reader, "opening-hours", archive)).toMatchObject(failure(403, "FORBIDDEN"));
    expect(await decideOn(owner, "opening-hours", { ...archive, reason: " " })).toMatchObject(
      failure(400, "INVALID_INPUT"),
    );
    expect(await decideOn(owner, "opening-hours", { ...archive, reason: "secret=abc" })).toMatchObject(
      failure(400, "INVALID_INPUT"),
    );
    expect(await decideOn(owner, "opening-hours", { ...archive, revision: 4 })).toMatchObject(
      failure(409, "VERSION_CONFLICT"),
    );
    expect(await decideOn(owner, "opening-hours", { ...archive, itemId: "0".repeat(32) })).toMatchObject(
      failure(409, "VERSION_CONFLICT"),
    );
    expect(await decideOn(owner, "absent", archive)).toMatchObject(failure(404, "NOT_FOUND"));
    expect((await decideOn(member, "opening-hours", archive)).data).toMatchObject({
      status: "archived",
      confirmedBy: member.userId,
      rationale: "Checked with the team",
      revision: 2,
    });
  });

  test("an archived, replaced or in review memory leaves the agent's search and comes back when confirmed", async () => {
    expect(await searchSlugs(owner, "opening")).toHaveLength(2);
    await decideOn(owner, "opening-hours", { action: "archive", revision: 1 });
    expect(await searchSlugs(owner, "opening")).toEqual(["opening-hours-new"]);
    await decideOn(owner, "opening-hours", { action: "confirm", revision: 2 });
    expect(await searchSlugs(owner, "opening")).toHaveLength(2);
    await decideOn(owner, "opening-hours", { action: "review", revision: 3 });
    expect(await searchSlugs(owner, "opening")).toEqual(["opening-hours-new"]);
    expect((await send<Page<MemoryView>>(owner, "GET", "/memories?query=opening")).data.total).toBe(2);
  });

  test("a replaced memory points to the current one, until that one disappears", async () => {
    const target = await itemOf(owner, "opening-hours-new");
    const supersede = {
      action: "supersede",
      revision: 1,
      target: "opening-hours-new",
      targetId: target.id,
      targetRevision: 1,
    };
    expect(await decideOn(owner, "opening-hours", { ...supersede, targetId: "0".repeat(32) })).toMatchObject(
      failure(409, "VERSION_CONFLICT"),
    );
    expect(await decideOn(owner, "opening-hours", { action: "supersede", revision: 1 })).toMatchObject(
      failure(400, "INVALID_INPUT"),
    );
    expect((await decideOn(owner, "opening-hours", supersede)).data).toMatchObject({
      status: "superseded",
      successorSlug: "opening-hours-new",
    });
    const network = await send<Page<KnowledgeEdge>>(owner, "GET", "/knowledge/network?q=opening&folderId=none");
    expect(network.data.items).toMatchObject([
      { from: { slug: "opening-hours-new" }, to: { slug: "opening-hours" }, relation: "supersedes" },
    ]);
    expect(
      await decideOn(owner, "opening-hours-new", {
        action: "supersede",
        revision: 1,
        target: "opening-hours",
        targetRevision: 2,
      }),
    ).toMatchObject(failure(409, "CONFLICT"));
    await send(owner, "DELETE", "/memories/opening-hours-new");
    expect(await itemOf(owner, "opening-hours")).toMatchObject({ successorSlug: null, confirmedAt: null });
  });

  test("a pinned memory is always current and pinning clears the decision", async () => {
    await decideOn(owner, "opening-hours", { action: "archive", revision: 1 });
    await send(owner, "PATCH", "/memories/opening-hours", { pinned: true });
    const pinned = await itemOf(owner, "opening-hours");
    expect(pinned).toMatchObject({ status: "current", pinned: true });
    expect(await decideOn(owner, "opening-hours", { action: "archive", revision: pinned.revision })).toMatchObject(
      failure(403, "FORBIDDEN"),
    );
  });

  test("a new text removes the confirmation", async () => {
    await decideOn(owner, "opening-hours", { action: "confirm", revision: 1 });
    expect((await itemOf(owner, "opening-hours")).confirmedBy).toBe(owner.userId);
    await send(member, "PATCH", "/memories/opening-hours", { body: "opening hours from eight" });
    expect(await itemOf(owner, "opening-hours")).toMatchObject({
      confirmedBy: null,
      confirmedAt: null,
      rationale: null,
    });
  });

  test("a private memory does not replace a shared one", async () => {
    await addMemory(owner, "own-hours", { visibility: "private" });
    expect(
      await decideOn(owner, "opening-hours", {
        action: "supersede",
        revision: 1,
        target: "own-hours",
        targetRevision: 1,
      }),
    ).toMatchObject(failure(409, "CONFLICT"));
    const targets = async (slug: string, search = "") =>
      (
        await send<Page<KnowledgeItem>>(owner, "GET", `/memories/${slug}/decision-targets?action=supersede${search}`)
      ).data.items.map((item) => item.slug);
    expect(await targets("opening-hours")).toEqual(["opening-hours-new"]);
    expect(await targets("opening-hours", "&q=absent")).toEqual([]);
    expect(await targets("own-hours")).toEqual([]);
  });

  test("a storage failure keeps the previous status", async () => {
    const failed = await withQueryFaultAsync(
      (sql) => sql.startsWith("INSERT INTO knowledge_events"),
      () => decideOn(owner, "opening-hours", { action: "archive", revision: 1 }),
    );
    expect(failed).toMatchObject(failure(500, "STORAGE_FAILED"));
    expect(await itemOf(owner, "opening-hours")).toMatchObject({ status: "current", revision: 1 });
  });
});

describe("an exception by folder and date", () => {
  let parent: string;
  let child: string;

  const exception = (json: Record<string, unknown> = {}) =>
    decideOn(owner, "store-hours", {
      action: "exception",
      revision: 1,
      target: "general-hours",
      targetRevision: 1,
      until: tomorrow(),
      ...json,
    });

  beforeEach(async () => {
    parent = await addFolder(owner, "Company");
    child = await addFolder(owner, "Store", { parentId: parent });
    await addMemory(owner, "general-hours", { body: "opening hours of the company", folderId: parent });
    await addMemory(owner, "store-hours", { body: "opening hours of the store", folderId: child });
  });

  test("needs a future date and a current memory of the same or the parent folder", async () => {
    expect(await exception({ until: undefined })).toMatchObject(failure(400, "INVALID_INPUT"));
    expect(await exception({ until: "2020-01-01T00:00:00.000Z" })).toMatchObject(failure(400, "INVALID_INPUT"));
    const elsewhere = await addFolder(owner, "Elsewhere");
    await addMemory(owner, "other-hours", { folderId: elsewhere });
    expect(await exception({ target: "other-hours" })).toMatchObject(failure(409, "CONFLICT"));
    const targets = await send<Page<KnowledgeItem>>(
      owner,
      "GET",
      "/memories/store-hours/decision-targets?action=exception",
    );
    expect(targets.data.items.map(({ slug }) => slug)).toEqual(["general-hours"]);
    expect((await exception()).data).toMatchObject({ status: "current", exceptionSlug: "general-hours" });
  });

  test("only one is active per folder and the general memory cannot change status meanwhile", async () => {
    await exception();
    await addMemory(owner, "store-hours-too", { folderId: child });
    expect(
      await decideOn(owner, "store-hours-too", {
        action: "exception",
        revision: 1,
        target: "general-hours",
        targetRevision: 1,
        until: tomorrow(),
      }),
    ).toMatchObject(failure(409, "CONFLICT"));
    expect(await decideOn(owner, "general-hours", { action: "archive", revision: 1 })).toMatchObject(
      failure(409, "CONFLICT"),
    );
    expect((await send<Page<KnowledgeEdge>>(owner, "GET", "/knowledge/network")).data.items).toMatchObject([
      { from: { slug: "store-hours" }, to: { slug: "general-hours" }, relation: "exception" },
    ]);
  });

  test("stops counting when the date passes", async () => {
    await exception();
    db.query("UPDATE knowledge_items SET valid_until = '2026-01-01T00:00:00.000Z' WHERE slug = 'store-hours'").run();
    expect((await itemOf(owner, "store-hours")).status).toBe("expired");
    expect(await searchSlugs(owner, "opening")).toEqual(["general-hours"]);
    expect((await send<Page<KnowledgeEdge>>(owner, "GET", "/knowledge/network")).data.total).toBe(0);
  });

  test("goes to review when either side moves to another folder", async () => {
    await exception();
    await send(owner, "PATCH", "/memories/general-hours", { folderId: null });
    expect(await itemOf(owner, "store-hours")).toMatchObject({
      status: "review",
      exceptionSlug: null,
      validUntil: null,
    });
    const { revision } = await itemOf(owner, "store-hours");
    const base = await itemOf(owner, "general-hours");
    expect((await exception({ revision, targetRevision: base.revision })).status).toBe(200);
    await send(owner, "DELETE", `/memory-folders/${child}`);
    expect(await itemOf(owner, "store-hours")).toMatchObject({ status: "review", folderId: null });
  });
});

describe("conflicts and duplicates", () => {
  test("finds the same title, the same text and opposite rules, and filters on the server", async () => {
    const folderId = await addFolder(owner, "Team");
    await addMemory(owner, "deploy-friday", { name: "Deploy day", body: "Always deploy the api on friday" });
    await addMemory(owner, "deploy-monday", { name: "Deploy window", body: "Always deploy the api on monday" });
    await addMemory(owner, "copy-one", { name: "One", body: "the very same long text here", folderId });
    await addMemory(owner, "copy-two", { name: "Two", body: "the very same long text here", folderId });
    await addMemory(owner, "title-one", { name: "Same title" });
    await addMemory(owner, "title-two", { name: "same title" });
    const all = await conflictsOf(owner);
    expect(all.items.map(({ reason }) => reason)).toEqual(["conflict", "duplicate", "similar_title"]);
    expect(await conflictsOf(owner, "?limit=1")).toMatchObject({ total: 3, nextCursor: 1 });
    expect((await conflictsOf(owner, "?reason=conflict")).total).toBe(1);
    expect((await conflictsOf(owner, "?reason=repeated")).total).toBe(2);
    expect((await conflictsOf(owner, `?folderId=${folderId}`)).total).toBe(1);
    expect((await conflictsOf(owner, "?slug=title-two")).total).toBe(1);
    expect((await conflictsOf(owner, "?q=copy")).total).toBe(1);
    const [, middle] = all.items;
    const pair = await send<KnowledgeConflictPair>(
      owner,
      "GET",
      `/knowledge/conflicts/pair?itemId=${middle?.item.id}&otherId=${middle?.other.id}`,
    );
    expect(pair.data).toMatchObject({
      itemBody: "the very same long text here",
      canKeepItem: true,
      canMerge: true,
      blocked: null,
      position: 2,
      total: 3,
      previous: { itemId: all.items[0]?.item.id },
      next: { itemId: all.items[2]?.item.id },
    });
    const outside = await send<KnowledgeConflictPair>(
      owner,
      "GET",
      `/knowledge/conflicts/pair?itemId=${middle?.item.id}&otherId=${middle?.other.id}&reason=conflict`,
    );
    expect(outside.data).toMatchObject({ position: null, previous: null, next: { itemId: all.items[0]?.item.id } });
  });

  test("a dismissed pair stays away until one side changes", async () => {
    await addMemory(owner, "title-one", { name: "Same title" });
    await addMemory(owner, "title-two", { name: "Same title" });
    const { item, other } = await firstConflict(owner);
    const dismissal = { itemId: item.id, revision: 1, targetId: other.id, targetRevision: 1 };
    const dismiss = (caller: Caller, json: Record<string, unknown> = {}) =>
      send(caller, "POST", "/knowledge/conflicts/dismiss", { ...dismissal, ...json });
    expect(await dismiss(await agentOf(owner))).toMatchObject(failure(403, "FORBIDDEN"));
    expect(await dismiss(owner, { revision: 5 })).toMatchObject(failure(409, "VERSION_CONFLICT"));
    expect((await dismiss(member)).data).toEqual({ dismissed: true });
    expect((await conflictsOf(owner)).total).toBe(0);
    await send(owner, "PATCH", `/memories/${other.slug}`, { description: "changed" });
    expect((await conflictsOf(owner)).total).toBe(1);
    await addMemory(owner, "unrelated");
    const unrelated = await itemOf(owner, "unrelated");
    expect(await dismiss(owner, { targetId: unrelated.id })).toMatchObject(failure(409, "VERSION_CONFLICT"));
  });

  test("a pinned side asks for the permission to pin", async () => {
    await addMemory(owner, "title-one", { name: "Same title", pinned: true });
    await addMemory(owner, "title-two", { name: "Same title" });
    const role = await createRole(owner, "Writer", ["memories.write"]);
    const writer = await joinTeam(owner, "Writer", role.data.id);
    const conflict = await firstConflict(writer);
    expect(conflict.canDismiss).toBe(false);
    const { item, other } = conflict;
    expect(
      await send(writer, "POST", "/knowledge/conflicts/dismiss", {
        itemId: item.id,
        revision: item.revision,
        targetId: other.id,
        targetRevision: other.revision,
      }),
    ).toMatchObject(failure(403, "FORBIDDEN"));
    const pair = await send<KnowledgeConflictPair>(
      owner,
      "GET",
      `/knowledge/conflicts/pair?itemId=${item.id}&otherId=${other.id}`,
    );
    expect(pair.data).toMatchObject({ blocked: "pinned", canMerge: false });
    expect(await send(owner, "POST", "/knowledge/conflicts/resolve", resolutionOf(conflict))).toMatchObject(
      failure(403, "FORBIDDEN"),
    );
  });

  test("resolving keeps one, joins the text and replaces the other", async () => {
    await addMemory(owner, "title-one", { name: "Same title" });
    await addMemory(owner, "title-two", { name: "Same title" });
    const { item } = await firstConflict(owner);
    await decideOn(owner, item.slug, { action: "review", revision: 1 });
    const conflict = await firstConflict(owner);
    const resolution = resolutionOf(conflict);
    const resolve = (caller: Caller, json: Record<string, unknown> = {}) =>
      send(caller, "POST", "/knowledge/conflicts/resolve", { ...resolution, ...json });
    expect(await resolve(await agentOf(owner))).toMatchObject(failure(403, "FORBIDDEN"));
    expect(await resolve(owner, { keepRevision: 9 })).toMatchObject(failure(409, "VERSION_CONFLICT"));
    expect(await resolve(owner, { dropRevision: 9 })).toMatchObject(failure(409, "VERSION_CONFLICT"));
    expect(await resolve(owner, { body: "token=abc" })).toMatchObject(failure(400, "INVALID_INPUT"));
    expect((await resolve(owner, { body: "joined text", reason: "Same subject" })).data).toEqual({ resolved: true });
    expect((await send<MemoryView>(owner, "GET", `/memories/${conflict.item.slug}`)).data.body).toBe("joined text");
    expect((await itemOf(owner, conflict.item.slug)).status).toBe("current");
    expect(await itemOf(owner, conflict.other.slug)).toMatchObject({
      status: "superseded",
      successorSlug: conflict.item.slug,
    });
    expect((await conflictsOf(owner)).total).toBe(0);
  });

  test("the required review and an active exception close the resolution, without changing anything", async () => {
    await addMemory(owner, "title-one", { name: "Same title" });
    await addMemory(owner, "title-two", { name: "Same title" });
    const conflict = await firstConflict(owner);
    const { item, other } = conflict;
    const pairOf = async () =>
      (
        await send<KnowledgeConflictPair>(
          owner,
          "GET",
          `/knowledge/conflicts/pair?itemId=${item.id}&otherId=${other.id}`,
        )
      ).data;
    await requireReview(owner, true);
    expect(await pairOf()).toMatchObject({ blocked: "review", canKeepItem: false });
    for (const extra of [{}, { body: "joined text" }]) {
      expect(
        await send(owner, "POST", "/knowledge/conflicts/resolve", { ...resolutionOf(conflict), ...extra }),
      ).toMatchObject(failure(403, "APPROVAL_REQUIRED"));
    }
    expect((await itemOf(owner, item.slug)).revision).toBe(1);
    await requireReview(owner, false);
    const agent = await agentOf(owner);
    const seen = await send<KnowledgeConflictPair>(
      agent,
      "GET",
      `/knowledge/conflicts/pair?itemId=${item.id}&otherId=${other.id}`,
    );
    expect(seen.data).toMatchObject({ blocked: "permission", conflict: { canDismiss: false } });
    db.query("UPDATE knowledge_items SET exception_for = ?, valid_until = ? WHERE slug = 'title-one'").run(
      other.slug === "title-one" ? item.id : other.id,
      tomorrow(),
    );
    expect((await conflictsOf(owner)).total).toBe(0);
  });

  test("never joins memories of different audiences or a skill", async () => {
    await addMemory(owner, "title-one", { name: "Same title" });
    await addMemory(owner, "own-title", { name: "Same title", visibility: "private" });
    await addSkill(owner, "same-title", { name: "Same title" });
    expect((await conflictsOf(owner)).total).toBe(0);
    const [shared, own, skill] = [
      await itemOf(owner, "title-one"),
      await itemOf(owner, "own-title"),
      await itemOf(owner, "same-title", "skill"),
    ];
    const resolve = (keep: KnowledgeItem, drop: KnowledgeItem) =>
      send(owner, "POST", "/knowledge/conflicts/resolve", {
        keepId: keep.id,
        keepRevision: keep.revision,
        dropId: drop.id,
        dropRevision: drop.revision,
      });
    expect(await resolve(shared, own)).toMatchObject(failure(409, "CONFLICT"));
    expect(await resolve(own, shared)).toMatchObject(failure(409, "CONFLICT"));
    expect(await resolve(shared, skill)).toMatchObject(failure(404, "NOT_FOUND"));
    await addMemory(owner, "unrelated");
    expect(await resolve(shared, await itemOf(owner, "unrelated"))).toMatchObject(failure(409, "VERSION_CONFLICT"));
  });
});
