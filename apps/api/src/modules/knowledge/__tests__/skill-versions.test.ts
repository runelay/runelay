import { beforeEach, describe, expect, spyOn, test } from "bun:test";
import type {
  KnowledgeDetail,
  KnowledgeInsights,
  KnowledgeItem,
  Page,
  SkillResponsibility,
  SkillRevision,
  SkillSnapshot,
  SkillView,
} from "@runelay/shared";
import { db } from "@/db/connection";
import * as connections from "@/modules/connectors/services/connection.service";
import { SKILL_SNAPSHOT_MAX_BYTES } from "@/modules/knowledge/constants/knowledge.constants";
import { withQueryFaultAsync } from "../../../../test/db-fault-helpers";
import { resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import { addSkill, agentOf, type Caller, detailOf, failure, itemOf, send } from "../../../../test/knowledge-helpers";
import { changeRole, createRole, joinTeam, memberIdOf } from "../../../../test/team-helpers";

let owner: TestAccount;
let member: TestAccount;

const versionsOf = async (caller: Caller, search = "") =>
  (await send<Page<SkillRevision>>(caller, "GET", `/skills/release/versions${search}`)).data;

const restore = async (caller: Caller, revision: number, expectedRevision?: number) =>
  send<KnowledgeItem>(caller, "POST", "/skills/release/restore", {
    revision,
    expectedRevision: expectedRevision ?? (await itemOf(caller, "release", "skill")).revision,
  });

beforeEach(async () => {
  resetDatabase();
  owner = await signUp("Skill Owner");
  member = await joinTeam(owner, "Member");
  await addSkill(owner, "release", {
    name: "Release",
    description: "first",
    body: "body 1",
    files: [{ path: "guide.md", content: "guide 1" }],
  });
});

describe("versions of a skill", () => {
  test("keeps the text, the files and who wrote each version", async () => {
    await send(member, "PATCH", "/skills/release", {
      name: "Release app",
      body: "body 2",
      files: [{ path: "other.md", content: "other 2" }],
    });
    expect(await versionsOf(owner)).toMatchObject({
      total: 1,
      items: [{ revision: 1, name: "Release", fileCount: 1, editorName: "Skill Owner", editedByAgent: false }],
    });
    expect((await send<SkillSnapshot>(member, "GET", "/skills/release/versions/1")).data).toEqual({
      revision: 1,
      name: "Release",
      description: "first",
      body: "body 1",
      files: [{ path: "guide.md", content: "guide 1" }],
    });
    expect(await detailOf(owner, "skill", "release")).toMatchObject({ editorName: "Member", editedByAgent: false });
    for (const revision of ["2", "99", "abc"]) {
      expect(await send(owner, "GET", `/skills/release/versions/${revision}`)).toMatchObject(failure(404, "NOT_FOUND"));
    }
  });

  test("keeps the last ten and their files", async () => {
    for (let index = 2; index <= 13; index += 1)
      await send(owner, "PATCH", "/skills/release", { body: `body ${index}` });
    const page = await versionsOf(owner, "?limit=4");
    expect(page).toMatchObject({ total: 10, nextCursor: 4 });
    expect(page.items.map(({ revision }) => revision)).toEqual([12, 11, 10, 9]);
    expect(db.query("SELECT COUNT(*) AS total FROM knowledge_skill_files").get()).toEqual({ total: 10 });
  });

  test("restoring brings text and files back as a new version", async () => {
    await send(owner, "PATCH", "/skills/release", { body: "body 2", files: [] });
    expect((await restore(owner, 1)).data.revision).toBeGreaterThan(2);
    expect((await send<SkillView>(owner, "GET", "/skills/release")).data).toMatchObject({
      body: "body 1",
      files: [{ path: "guide.md" }],
    });
    expect((await versionsOf(owner)).items[0]).toMatchObject({ revision: 2, fileCount: 0 });
  });

  test("only a person who writes skills restores, from the revision on screen", async () => {
    await send(owner, "PATCH", "/skills/release", { body: "body 2" });
    expect(await restore(await agentOf(owner), 1)).toMatchObject(failure(403, "FORBIDDEN"));
    const role = await createRole(owner, "Memories only", ["memories.write"]);
    const reader = await joinTeam(owner, "Reader", role.data.id);
    expect(await restore(reader, 1)).toMatchObject(failure(403, "FORBIDDEN"));
    expect(await restore(owner, 1, 1)).toMatchObject(failure(409, "VERSION_CONFLICT"));
    expect(await restore(owner, 77)).toMatchObject(failure(404, "NOT_FOUND"));
    expect((await send<SkillView>(owner, "GET", "/skills/release")).data.body).toBe("body 2");
  });

  test("who cannot see the skill sees no version, and changing the audience starts a new history", async () => {
    await send(owner, "PATCH", "/skills/release", { body: "body 2" });
    const stranger = await signUp("Stranger");
    for (const path of ["versions", "versions/1"]) {
      expect(await send(stranger, "GET", `/skills/release/${path}`)).toMatchObject(failure(404, "NOT_FOUND"));
    }
    await send(owner, "PATCH", "/skills/release", { visibility: "private", body: "own text" });
    await send(owner, "PATCH", "/skills/release", { body: "own text 2" });
    expect(await send(member, "GET", "/skills/release/versions")).toMatchObject(failure(404, "NOT_FOUND"));
    expect((await versionsOf(owner)).total).toBe(1);
    await send(owner, "PATCH", "/skills/release", { visibility: "shared" });
    expect((await versionsOf(member)).total).toBe(0);
    expect(await send(member, "GET", "/skills/release/versions/3")).toMatchObject(failure(404, "NOT_FOUND"));
  });

  test("a failure in the middle of a restore changes nothing", async () => {
    await send(owner, "PATCH", "/skills/release", { body: "body 2" });
    const before = await itemOf(owner, "release", "skill");
    const failed = await withQueryFaultAsync(
      (sql) => sql.startsWith("DELETE FROM skill_files"),
      () => restore(owner, 1, before.revision),
    );
    expect(failed).toMatchObject(failure(500, "STORAGE_FAILED"));
    expect(await itemOf(owner, "release", "skill")).toEqual(before);
  });

  test("refuses to open a version whose files are too large", async () => {
    await send(owner, "PATCH", "/skills/release", { body: "body 2" });
    db.query("UPDATE knowledge_skill_files SET content = CAST(zeroblob(?) AS TEXT)").run(SKILL_SNAPSHOT_MAX_BYTES + 1);
    expect((await send(owner, "GET", "/skills/release/versions/1")).error?.code).toBe("QUOTA_EXCEEDED");
  });
});

describe("what a skill needs to run", () => {
  const addSource = (name: string, status: string, { enabled = 1, ownerId = null as string | null } = {}) => {
    db.query(
      `INSERT INTO sources (organization_id, name, config, oauth, status, enabled, owner_user_id)
       VALUES (?, ?, '{}', '{}', ?, ?, ?)`,
    ).run(owner.organizationId, name, status, enabled, ownerId);
  };

  test("tells the state of each connection without naming a private one", async () => {
    addSource("github", "ok");
    addSource("gmail", "ok");
    addSource("linear", "needs_auth");
    addSource("drive", "ok", { enabled: 0 });
    addSource("vault", "ok", { ownerId: owner.userId });
    db.query(
      "INSERT INTO source_context (organization_id, source_name, kind, slug) VALUES (?, 'linear', 'skill', 'release')",
    ).run(owner.organizationId);
    const body = "requires: github.create_issue, github.absent, gmail.send, drive.list, vault.read, not valid!, drive";
    await send(owner, "PATCH", "/skills/release", { body });
    const tools = spyOn(connections, "openToolNames").mockImplementation(({ name }) =>
      name === "github" ? ["create_issue"] : null,
    );
    try {
      const { requirements } = (await send<KnowledgeDetail>(member, "GET", "/knowledge/items/skill/release")).data;
      expect(requirements).toEqual([
        { operation: "drive", connection: "disabled" },
        { operation: "drive.list", connection: "disabled" },
        { operation: "github.absent", connection: "missing" },
        { operation: "github.create_issue", connection: "ok" },
        { operation: "gmail.send", connection: "idle" },
        { operation: "linear", connection: "needs_auth" },
        { operation: "vault.read", connection: "missing" },
      ]);
    } finally {
      tools.mockRestore();
    }
  });
});

describe("who takes care of a skill", () => {
  const respond = async (caller: Caller, action: string, json: Record<string, unknown> = {}) => {
    const { id: itemId, revision: expectedRevision } = await itemOf(owner, "release", "skill");
    return send<SkillResponsibility>(caller, "POST", "/skills/release/responsibility", {
      action,
      itemId,
      expectedRevision,
      ...json,
    });
  };
  const singles = async (search = "") =>
    (await send<Page<KnowledgeItem>>(owner, "GET", `/knowledge/responsibilities${search}`)).data;

  test("a person takes it and leaves it, never an agent", async () => {
    expect(await respond(await agentOf(owner), "take")).toMatchObject(failure(403, "FORBIDDEN"));
    expect(await respond(owner, "take", { expectedRevision: 9 })).toMatchObject(failure(409, "VERSION_CONFLICT"));
    expect((await respond(owner, "take")).data).toEqual({ people: 1, declaredByMe: true, canDeclare: true });
    expect((await respond(member, "take")).data).toEqual({ people: 2, declaredByMe: true, canDeclare: true });
    expect((await respond(owner, "leave")).data).toEqual({ people: 1, declaredByMe: false, canDeclare: true });
    expect((await detailOf(owner, "skill", "release")).responsibility).toMatchObject({ people: 1 });
    expect((await detailOf(await agentOf(owner), "skill", "release")).responsibility).toBeNull();
  });

  test("who manages people sees the skills that depend on one person", async () => {
    await respond(member, "take");
    expect((await singles()).items.map(({ slug }) => slug)).toEqual(["release"]);
    expect((await singles("?q=absent")).total).toBe(0);
    const insights = await send<KnowledgeInsights>(owner, "GET", "/knowledge/insights");
    expect(insights.data.singleOwnerSkills).toBe(1);
    expect(await send(member, "GET", "/knowledge/responsibilities")).toMatchObject(failure(403, "FORBIDDEN"));
    await respond(owner, "take");
    expect((await singles()).total).toBe(0);
    const role = await createRole(owner, "Memories only", ["memories.write"]);
    await changeRole(owner, await memberIdOf(owner, member), role.data.id);
    expect((await singles()).total).toBe(1);
  });

  test("it ends when the person leaves, the skill turns private or is disabled", async () => {
    await respond(member, "take");
    await send(owner, "DELETE", `/organizations/members/${await memberIdOf(owner, member)}`);
    expect(db.query("SELECT COUNT(*) AS total FROM knowledge_responsibilities").get()).toEqual({ total: 0 });
    await respond(owner, "take");
    await send(owner, "PATCH", "/skills/release", { enabled: false });
    expect(await respond(owner, "take")).toMatchObject(failure(404, "NOT_FOUND"));
    expect((await singles()).total).toBe(0);
    await send(owner, "PATCH", "/skills/release", { enabled: true, visibility: "private" });
    expect(await respond(owner, "take")).toMatchObject(failure(404, "NOT_FOUND"));
    expect(db.query("SELECT COUNT(*) AS total FROM knowledge_responsibilities").get()).toEqual({ total: 0 });
  });
});
