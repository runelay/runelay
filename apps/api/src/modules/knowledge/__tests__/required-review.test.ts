import { beforeEach, describe, expect, test } from "bun:test";
import type { KnowledgeCapabilities, SkillView } from "@runelay/shared";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import { runAgent, setAgentSettings } from "../../../../test/agent-helpers";
import { createApiKey, resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import {
  addFolder,
  addMemory,
  addSkill,
  agentOf,
  decideOn,
  failure,
  itemOf,
  requireReview,
  send,
} from "../../../../test/knowledge-helpers";
import { protect, unlocked } from "../../../../test/protection-helpers";
import { joinTeam } from "../../../../test/team-helpers";

const REFUSED = failure(403, "APPROVAL_REQUIRED");

let owner: TestAccount;
let member: TestAccount;

const memory = (slug: string, json: Record<string, unknown> = {}) => ({
  slug,
  name: slug,
  type: "project",
  body: "new text",
  ...json,
});

beforeEach(async () => {
  resetDatabase();
  owner = await signUp("Review Owner");
  member = await joinTeam(owner, "Member");
  await addMemory(owner, "team-note");
  await addMemory(member, "own-note", { visibility: "private" });
  await addSkill(owner, "team-skill", { files: [{ path: "guide.md", content: "first" }] });
  await addSkill(member, "own-skill", { visibility: "private" });
});

describe("the setting", () => {
  test("starts off and only a person who manages the organization turns it on", async () => {
    const read = async () => (await send<KnowledgeCapabilities>(owner, "GET", "/knowledge/capabilities")).data;
    expect(await read()).toEqual({ requireReview: false, canReview: true, canManage: true });
    expect(await requireReview(member, true)).toMatchObject(failure(403, "FORBIDDEN"));
    expect(await requireReview(await agentOf(owner), true)).toMatchObject(failure(403, "FORBIDDEN"));
    expect((await requireReview(owner, true)).data).toMatchObject({ requireReview: true });
    expect(await read()).toMatchObject({ requireReview: true });
    expect((await send<KnowledgeCapabilities>(member, "GET", "/knowledge/capabilities")).data).toEqual({
      requireReview: true,
      canReview: false,
      canManage: false,
    });
  });

  test("one organization does not change another", async () => {
    const other = await signUp("Other");
    await requireReview(owner, true);
    expect((await send(other, "GET", "/knowledge/capabilities")).data).toMatchObject({ requireReview: false });
    expect((await send(other, "POST", "/memories", memory("free"))).status).toBe(201);
  });

  test("turning it off asks a protected account to unlock", async () => {
    const guarded = await protect(owner);
    expect((await requireReview(guarded, true)).status).toBe(200);
    expect(await requireReview(guarded, false)).toMatchObject({ data: null, error: { code: "UNLOCK_REQUIRED" } });
    expect((await send(owner, "GET", "/knowledge/capabilities")).data).toMatchObject({ requireReview: true });
    const token = await unlocked(guarded);
    expect((await requireReview(guarded, false, { "x-runelay-unlock-token": token })).data).toMatchObject({
      requireReview: false,
    });
  });
});

describe("with the review on, shared content only changes through a proposal", () => {
  beforeEach(async () => {
    await requireReview(owner, true);
  });

  test("refuses to create, edit and import memories, for people and agents", async () => {
    await setAgentSettings(owner, { agentItemsVisibility: "shared" });
    for (const caller of [owner, member, await agentOf(owner)]) {
      expect(await send(caller, "POST", "/memories", memory("fresh"))).toMatchObject(REFUSED);
      expect(await send(caller, "PATCH", "/memories/team-note", { body: "changed" })).toMatchObject(REFUSED);
      expect(await send(caller, "POST", "/memories/import", { memories: [memory("team-note")] })).toMatchObject(
        REFUSED,
      );
      expect(await send(caller, "POST", "/memories/import", { memories: [memory("fresh")] })).toMatchObject(REFUSED);
    }
    const mixed = [memory("mine", { visibility: "private" }), memory("fresh")];
    expect(await send(member, "POST", "/memories/import", { memories: mixed })).toMatchObject(REFUSED);
    expect((await send(member, "GET", "/memories/mine")).status).toBe(404);
    expect((await itemOf(owner, "team-note")).revision).toBe(1);
  });

  test("refuses to share a private memory, alone or in bulk, and to move a shared one", async () => {
    const folderId = await addFolder(owner, "Team");
    expect(await send(member, "PATCH", "/memories/own-note", { visibility: "shared" })).toMatchObject(REFUSED);
    expect(
      await send(member, "PATCH", "/memories/bulk/visibility", { slugs: ["own-note"], visibility: "shared" }),
    ).toMatchObject(REFUSED);
    expect(await send(owner, "PATCH", "/memories/team-note", { folderId })).toMatchObject(REFUSED);
    expect(await send(owner, "POST", "/memories/bulk/folder", { slugs: ["team-note"], folderId })).toMatchObject(
      REFUSED,
    );
    expect((await send(member, "POST", "/memories/bulk/folder", { slugs: ["own-note"], folderId })).status).toBe(200);
  });

  test("refuses to create, edit, share, import and restore skills", async () => {
    const skill = { slug: "fresh", name: "fresh", body: "steps" };
    expect(await send(owner, "POST", "/skills", skill)).toMatchObject(REFUSED);
    expect(await send(owner, "PATCH", "/skills/team-skill", { body: "changed" })).toMatchObject(REFUSED);
    expect(await send(owner, "PATCH", "/skills/team-skill", { enabled: false })).toMatchObject(REFUSED);
    expect(await send(member, "PATCH", "/skills/own-skill", { visibility: "shared" })).toMatchObject(REFUSED);
    expect(await send(owner, "POST", "/skills/import", { skills: [skill] })).toMatchObject(REFUSED);
    expect(await send(owner, "POST", "/skills/import", { skills: [{ ...skill, slug: "team-skill" }] })).toMatchObject(
      REFUSED,
    );
    expect((await send<SkillView>(owner, "GET", "/skills/team-skill")).data.body).toBe("steps of team-skill");
  });

  test("restoring an earlier version of a shared skill also waits for a review", async () => {
    await requireReview(owner, false);
    await send(owner, "PATCH", "/skills/team-skill", { body: "second" });
    await requireReview(owner, true);
    const { revision } = await itemOf(owner, "team-skill", "skill");
    expect(
      await send(owner, "POST", "/skills/team-skill/restore", { revision: 1, expectedRevision: revision }),
    ).toMatchObject(REFUSED);
    expect((await send<SkillView>(owner, "GET", "/skills/team-skill")).data.body).toBe("second");
  });

  test("a shared memory keeps its status, but can still be confirmed", async () => {
    await addMemory(member, "own-newer", { visibility: "private" });
    for (const action of ["archive", "review"]) {
      expect(await decideOn(owner, "team-note", { action, revision: 1 })).toMatchObject(REFUSED);
    }
    expect((await decideOn(owner, "team-note", { action: "confirm", revision: 1 })).data).toMatchObject({
      status: "current",
      revision: 2,
    });
    expect((await decideOn(member, "own-note", { action: "archive", revision: 1 })).data).toMatchObject({
      status: "archived",
    });
  });

  test("private memories and skills stay free", async () => {
    expect((await send(member, "PATCH", "/memories/own-note", { body: "changed" })).status).toBe(200);
    expect((await send(member, "PATCH", "/skills/own-skill", { body: "changed" })).status).toBe(200);
    expect((await send(member, "POST", "/memories", memory("mine", { visibility: "private" }))).status).toBe(201);
    expect(
      (await send(member, "POST", "/memories/import", { memories: [memory("mine-too", { visibility: "private" })] }))
        .status,
    ).toBe(200);
  });

  test("the MCP tools of an agent obey it, including a file of a skill and an import", async () => {
    await setAgentSettings(owner, { agentItemsVisibility: "shared" });
    const { id } = await createApiKey(owner, "writer");
    const caller: GatewayCaller = { organizationId: owner.organizationId, apiKeyId: id, viewerId: owner.userId };
    const refused = { data: null, error: { code: "APPROVAL_REQUIRED" } };
    for (const [method, args] of [
      ["write_memory", { slug: "fresh", name: "Fresh", body: "text" }],
      ["update_memory", { slug: "team-note", body: "changed" }],
      ["write_skill", { slug: "fresh", name: "Fresh", body: "text" }],
      ["write_skill_file", { slug: "team-skill", path: "guide.md", content: "changed" }],
    ] as const) {
      expect(await runAgent(caller, `runelay.${method}(${JSON.stringify(args)})`)).toMatchObject(refused);
    }
    const imported = await runAgent<{ failed: number; created: number }>(
      caller,
      `runelay.import_memory({ items: [${JSON.stringify({ slug: "fresh", name: "Fresh", body: "text" })}] })`,
    );
    expect(imported.data).toMatchObject({ failed: 1, created: 0 });
    expect((await send(owner, "GET", "/memories/fresh")).status).toBe(404);
  });
});

test("a refused write leaves no trace in the history", async () => {
  await requireReview(owner, true);
  const before = await send(owner, "GET", "/knowledge/timeline");
  await send(owner, "PATCH", "/memories/team-note", { body: "changed" });
  expect(await send(owner, "GET", "/knowledge/timeline")).toEqual(before);
});
