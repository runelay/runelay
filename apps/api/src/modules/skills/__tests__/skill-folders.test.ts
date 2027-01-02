import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type {
  BulkUpdateView,
  ContextBriefView,
  ContextHitView,
  ImportResultView,
  MemoryFolderView,
  SkillExportView,
  SkillPageView,
  SkillView,
} from "@runelay/shared";
import { db } from "@/db/connection";
import {
  SKILL_MOVE_HIDES_MESSAGE,
  SKILL_MOVE_OPENS_MESSAGE,
  SKILL_SHARE_FOLDER_MESSAGE,
} from "@/modules/skills/constants/skill.constants";
import { connectGateway, textOf } from "../../../../test/gateway-helpers";
import { body, call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { withEnv } from "../../../../test/sources-helpers";
import { createRole, joinTeam } from "../../../../test/team-helpers";

type Auth = { cookie: string } | { bearer: string };

let owner: TestAccount;
let member: TestAccount;
let insider: TestAccount;
let writer: TestAccount;
let insiderRole: string;
let vault: MemoryFolderView;
let payroll: MemoryFolderView;
let open: MemoryFolderView;
let guides: MemoryFolderView;
let restoreExecute: () => void;

const as = ({ cookie }: TestAccount): Auth => ({ cookie });

const send = async <T>(auth: Auth, path: string, method = "GET", json?: unknown) => {
  const response = await call(path, { method, ...auth, json });
  return { status: response.status, ...(await body<T>(response)) };
};

const makeFolder = async (name: string, parentId?: string) =>
  (await send<MemoryFolderView>(as(owner), "/v1/memory-folders", "POST", { name, color: "red", parentId })).data;

const makeSkill = (slug: string, fields: Record<string, unknown> = {}, auth: Auth = as(owner)) =>
  send<SkillView>(auth, "/v1/skills", "POST", { slug, name: `Name ${slug}`, body: "quartz routine", ...fields });

const listed = async (auth: Auth, search = "") =>
  (await send<SkillPageView>(auth, `/v1/skills?limit=100${search}`)).data.items.map(({ slug }) => slug);

const foldersOf = async (auth: Auth) => (await send<MemoryFolderView[]>(auth, "/v1/memory-folders")).data;

const move = (auth: Auth, slugs: string[], folderId: string | null) =>
  send<BulkUpdateView>(auth, "/v1/skills/bulk/folder", "POST", { slugs, folderId });

const versionsOf = async (slug: string) =>
  (await send<{ items: { revision: number }[] }>(as(owner), `/v1/skills/${slug}/versions`)).data.items.length;

beforeAll(async () => {
  restoreExecute = withEnv("RUNELAY_ENABLE_EXECUTE", false);
  owner = await signUp("Skill Folder Owner");
  member = await joinTeam(owner, "Skill Folder Member");
  insiderRole = (await createRole(owner, "Skill Insider", ["skills.write"])).data.id;
  insider = await joinTeam(owner, "Skill Folder Insider", insiderRole);
  const writerRole = (await createRole(owner, "Skill Remover", ["skills.write", "skills.delete"])).data.id;
  writer = await joinTeam(owner, "Skill Folder Remover", writerRole);
  vault = await makeFolder("Skill Vault");
  payroll = await makeFolder("Runbooks", vault.id);
  open = await makeFolder("Skill Open");
  guides = await makeFolder("Guides", open.id);
  expect((await makeSkill("vault-skill", { folderId: vault.id })).status).toBe(201);
  expect((await makeSkill("payroll-skill", { folderId: payroll.id })).status).toBe(201);
  expect((await makeSkill("open-skill", { folderId: open.id })).status).toBe(201);
  expect((await makeSkill("guide-skill", { folderId: guides.id })).status).toBe(201);
  expect((await makeSkill("loose-skill")).status).toBe(201);
  const restricted = await send<MemoryFolderView>(as(owner), `/v1/memory-folders/${vault.id}/access`, "PATCH", {
    roleIds: [insiderRole],
  });
  expect(restricted.data.roleIds).toEqual([insiderRole]);
});

afterAll(() => restoreExecute());

describe("filing a skill", () => {
  test("create, read, move and unfile keep folderId in list, detail and export", async () => {
    expect((await send<SkillView>(as(owner), "/v1/skills/guide-skill")).data.folderId).toBe(guides.id);
    const page = await send<SkillPageView>(as(owner), "/v1/skills?limit=100");
    expect(page.data.items.find(({ slug }) => slug === "loose-skill")?.folderId).toBeNull();
    expect(page.data.scopeFolderId).toBeUndefined();
    const moved = await send<SkillView>(as(owner), "/v1/skills/loose-skill", "PATCH", { folderId: open.id });
    expect(moved.data.folderId).toBe(open.id);
    const exported = await send<SkillExportView[]>(as(owner), "/v1/skills/export", "POST", { slugs: ["loose-skill"] });
    expect(exported.data[0]?.folderId).toBe(open.id);
    const cleared = await send<SkillView>(as(owner), "/v1/skills/loose-skill", "PATCH", { folderId: null });
    expect(cleared.data.folderId).toBeNull();
    expect((await makeSkill("nowhere", { folderId: "missing" })).error?.code).toBe("MEMORY_FOLDER_NOT_FOUND");
    expect((await send(as(owner), "/v1/skills/loose-skill", "PATCH", { folderId: "missing" })).status).toBe(404);
  });

  test("the list filters by folder with subfolders, by none and by a reference resolved on the server", async () => {
    expect(await listed(as(owner), `&folder=${open.id}`)).toEqual(["guide-skill", "open-skill"]);
    expect(await listed(as(owner), `&folder=${guides.id}`)).toEqual(["guide-skill"]);
    expect(await listed(as(owner), "&folder=none")).toContain("loose-skill");
    expect(await listed(as(owner), "&folder=none")).not.toContain("open-skill");
    expect(await listed(as(owner), `&folder=${open.id}&query=quartz`)).toEqual(["guide-skill", "open-skill"]);
    for (const ref of ["skill open", open.id]) {
      const page = await send<SkillPageView>(as(owner), `/v1/skills?folderRef=${encodeURIComponent(ref)}`);
      expect(page.data.scopeFolderId).toBe(open.id);
      expect(page.data.total).toBe(2);
    }
    const byPath = await send<SkillPageView>(
      as(owner),
      `/v1/skills?folderRef=${encodeURIComponent("Skill Open/guides")}`,
    );
    expect(byPath.data.scopeFolderId).toBe(guides.id);
    expect(byPath.data.items.map(({ slug }) => slug)).toEqual(["guide-skill"]);
    const empty = await makeFolder("Skill Empty");
    const none = await send<SkillPageView>(as(owner), "/v1/skills?folderRef=Skill%20Empty");
    expect(none.data).toMatchObject({ items: [], total: 0, scopeFolderId: empty.id });
    expect((await send(as(owner), "/v1/skills?folderRef=Nowhere")).error?.code).toBe("MEMORY_FOLDER_NOT_FOUND");
    expect((await send(as(owner), `/v1/skills?folderRef=Guides&folder=${open.id}`)).status).toBe(400);
  });

  test("a name shared by two subfolders asks for the id or the path", async () => {
    const other = await makeFolder("Skill Other");
    await makeFolder("guides", other.id);
    const ambiguous = await send(as(owner), "/v1/skills?folderRef=Guides");
    expect(ambiguous.status).toBe(400);
    expect(ambiguous.error?.message).toContain("Skill Open / Guides");
    expect(ambiguous.error?.message).toContain("Skill Other / guides");
    const exact = await send<SkillPageView>(
      as(owner),
      `/v1/skills?folderRef=${encodeURIComponent("Skill Open / Guides")}`,
    );
    expect(exact.data.scopeFolderId).toBe(guides.id);
    expect((await send(as(owner), `/v1/skills?folderRef=${"x".repeat(124)}`)).status).toBe(400);
  });

  test("folders count their skills per reader and deleting a folder unfiles them", async () => {
    const count = async (auth: Auth, id: string) => (await foldersOf(auth)).find((folder) => folder.id === id);
    expect((await count(as(owner), open.id))?.skillCount).toBe(1);
    expect((await count(as(owner), guides.id))?.skillCount).toBe(1);
    expect((await count(as(owner), vault.id))?.skillCount).toBe(1);
    expect(await count(as(member), vault.id)).toBeUndefined();
    const doomed = await makeFolder("Skill Doomed");
    await makeSkill("doomed-skill", { folderId: doomed.id });
    expect((await send(as(owner), `/v1/memory-folders/${doomed.id}`, "DELETE")).status).toBe(200);
    expect((await send<SkillView>(as(owner), "/v1/skills/doomed-skill")).data.folderId).toBeNull();
  });

  test("upload, import and the agent tool file a skill, and a push keeps the folder of what exists", async () => {
    const uploaded = await send<SkillView>(as(owner), "/v1/skills/upload", "POST", {
      filename: "uploaded-skill.md",
      content: "steps",
      folderId: guides.id,
    });
    expect(uploaded.data.folderId).toBe(guides.id);
    const imported = await send<ImportResultView>(as(owner), "/v1/skills/import", "POST", {
      skills: [
        { slug: "pushed-skill", name: "Pushed", body: "new", folderId: open.id },
        { slug: "guide-skill", name: "Guide", body: "pushed again", folderId: null },
      ],
    });
    expect(imported.data.written).toBe(2);
    expect((await send<SkillView>(as(owner), "/v1/skills/pushed-skill")).data.folderId).toBe(open.id);
    expect((await send<SkillView>(as(owner), "/v1/skills/guide-skill")).data.folderId).toBe(guides.id);
    const missing = await send(as(owner), "/v1/skills/import", "POST", {
      skills: [{ slug: "lost-skill", name: "Lost", body: "x", folderId: "missing" }],
    });
    expect(missing.error?.code).toBe("MEMORY_FOLDER_NOT_FOUND");
    const gateway = await connectGateway((await createApiKey(owner, "skill-agent")).key);
    const run = async (name: string, args: Record<string, unknown>) =>
      textOf(await gateway.callTool({ name, arguments: args }));
    expect(
      await run("write_skill", { slug: "agent-skill", body: "onyx drill", folder: "Skill Open / Guides" }),
    ).toContain(guides.id);
    expect(await run("write_skill", { slug: "agent-skill", body: "onyx drill v2" })).toContain(guides.id);
    expect(await run("write_skill", { slug: "agent-skill", body: "x", folder: "Guides", folderId: null })).toContain(
      "folder",
    );
    expect(await run("write_skill", { slug: "agent-skill", body: "onyx drill v3", folderId: null })).not.toContain(
      guides.id,
    );
    expect(await run("list_folders", {})).toContain("skillCount");
    await gateway.close();
  });

  test("search, brief and matches narrow to the folder and its subfolders", async () => {
    const search = async (query: string) =>
      (await send<ContextHitView[]>(as(owner), `/v1/context/search?limit=20&${query}`)).data;
    const inOpen = await search("query=quartz&folder=Skill%20Open");
    expect(inOpen.map(({ slug }) => slug)).toContain("open-skill");
    expect(inOpen.every(({ folderId }) => folderId === open.id || folderId === guides.id)).toBe(true);
    await send(as(owner), "/v1/skills/guide-skill", "PATCH", { body: "quartz routine" });
    const inGuides = await search(`query=quartz&folder=${encodeURIComponent("Skill Open / Guides")}`);
    expect(inGuides.find(({ slug }) => slug === "guide-skill")).toMatchObject({
      kind: "skill",
      folderId: guides.id,
      folder: "Skill Open / Guides",
    });
    const everywhere = await search("query=quartz&kind=skill");
    expect(everywhere.map(({ slug }) => slug)).toContain("vault-skill");
    const browsed = await search(`query=*&kind=skill&folder=${guides.id}`);
    expect(browsed.map(({ slug }) => slug)).toContain("guide-skill");
    expect(browsed.map(({ slug }) => slug)).not.toContain("open-skill");
    const brief = async (query: string) =>
      (await send<ContextBriefView>(as(owner), `/v1/context/brief?client=codex${query}`)).data.markdown;
    expect(await brief("")).toContain("open-skill");
    const scoped = await brief(`&folder=${guides.id}`);
    expect(scoped).toContain("guide-skill");
    expect(scoped).not.toContain("open-skill");
  });
});

describe("a restricted folder", () => {
  const surfaces = [
    "/v1/skills?limit=100",
    "/v1/skills?query=quartz",
    "/v1/context/search?query=quartz&limit=30",
    "/v1/context/search?query=quartz&kind=skill&limit=30",
    "/v1/context/matches?query=quartz&kind=skill",
    "/v1/context/brief?client=codex",
    "/v1/knowledge/timeline",
    "/v1/memory-folders",
    "/v1/activity/calls?limit=100",
  ];

  const seenBy = async (auth: Auth) => {
    const texts = await Promise.all(surfaces.map(async (path) => (await call(path, auth)).text()));
    const assisted = await call("/v1/context/assist", { method: "POST", ...auth, json: { intent: "quartz routine" } });
    const exported = await call("/v1/skills/export", {
      method: "POST",
      ...auth,
      json: { slugs: ["vault-skill", "payroll-skill", "open-skill"] },
    });
    return [...texts, await assisted.text(), await exported.text()].join("\n");
  };

  test("hides its skills from every read of a role outside it, through the panel and a key", async () => {
    await send(as(owner), "/v1/skills/payroll-skill", "PATCH", { files: [{ path: "notes.md", content: "salt" }] });
    const key = (await createApiKey(member, "outsider")).key;
    const direct = [
      "/v1/skills/vault-skill",
      "/v1/skills/payroll-skill/files?path=notes.md",
      "/v1/skills/vault-skill/versions",
      "/v1/knowledge/items/skill/vault-skill",
    ];
    for (const auth of [as(member), { bearer: key }]) {
      for (const path of direct) expect((await call(path, auth)).status).toBe(404);
      const seen = await seenBy(auth);
      expect(seen).toContain("open-skill");
      expect(seen).not.toContain("vault-skill");
      expect(seen).not.toContain("payroll-skill");
      expect(seen).not.toContain(vault.id);
      expect(seen).not.toContain(payroll.id);
    }
    for (const auth of [as(owner), as(insider)]) {
      const seen = await seenBy(auth);
      expect(seen).toContain("vault-skill");
      expect(seen).toContain("payroll-skill");
    }
    const status = async (auth: Auth) => (await send<{ skills: number }>(auth, "/v1/cli/status")).data.skills;
    expect((await status(as(insider))) - (await status(as(member)))).toBe(2);
    expect((await send(as(member), `/v1/skills?folder=${vault.id}`)).data).toMatchObject({ items: [], total: 0 });
    expect((await send(as(member), "/v1/skills?folderRef=Skill%20Vault")).error?.code).toBe("MEMORY_FOLDER_NOT_FOUND");
    expect((await send(as(member), "/v1/context/search?query=quartz&folder=Runbooks")).status).toBe(404);
  });

  test("never lets a role outside it write, move, import or delete what is inside", async () => {
    const patch = (slug: string, json: unknown) => send(as(writer), `/v1/skills/${slug}`, "PATCH", json);
    expect((await patch("vault-skill", { body: "taken" })).status).toBe(404);
    expect((await patch("open-skill", { folderId: vault.id })).error?.code).toBe("MEMORY_FOLDER_NOT_FOUND");
    expect((await makeSkill("sneak", { folderId: payroll.id }, as(writer))).error?.code).toBe(
      "MEMORY_FOLDER_NOT_FOUND",
    );
    expect((await makeSkill("vault-skill", {}, as(writer))).status).toBe(409);
    expect((await move(as(writer), ["vault-skill"], open.id)).data.updated).toBe(0);
    expect((await move(as(writer), ["open-skill"], vault.id)).status).toBe(404);
    expect((await send(as(writer), "/v1/skills/vault-skill", "DELETE")).status).toBe(404);
    const imported = await send<ImportResultView>(as(writer), "/v1/skills/import", "POST", {
      skills: [{ slug: "vault-skill", name: "Taken", body: "taken" }],
    });
    expect(imported.data.skipped).toEqual(["vault-skill"]);
    const upload = await send(as(writer), "/v1/skills/upload", "POST", {
      filename: "sneak-upload.md",
      content: "x",
      folderId: vault.id,
    });
    expect(upload.status).toBe(404);
    expect((await send<SkillView>(as(owner), "/v1/skills/vault-skill")).data.body).toBe("quartz routine");
  });

  test("hiding a skill needs deleting skills, showing it needs managing roles from the panel", async () => {
    await makeSkill("travels");
    const hidden = await move(as(insider), ["travels"], vault.id);
    expect(hidden.status).toBe(403);
    expect(hidden.error?.message).toBe(SKILL_MOVE_HIDES_MESSAGE);
    expect((await move(as(owner), ["travels"], vault.id)).data.updated).toBe(1);
    expect((await move(as(insider), ["travels"], payroll.id)).data.updated).toBe(1);
    const shown = await send(as(insider), "/v1/skills/travels", "PATCH", { folderId: null });
    expect(shown.status).toBe(403);
    expect(shown.error?.message).toBe(SKILL_MOVE_OPENS_MESSAGE);
    const key = (await createApiKey(owner, "mover")).key;
    expect((await move({ bearer: key }, ["travels"], null)).error?.message).toBe(SKILL_MOVE_OPENS_MESSAGE);
    expect((await move(as(owner), ["travels"], null)).data.updated).toBe(1);
  });

  test("a private skill stays with its owner and is not shared into a folder they cannot see", async () => {
    await makeSkill("kept", { visibility: "private" }, as(member));
    db.query("UPDATE skills SET folder_id = ? WHERE slug = 'kept'").run(vault.id);
    expect((await send<SkillView>(as(member), "/v1/skills/kept")).status).toBe(200);
    const shared = await send(as(member), "/v1/skills/kept", "PATCH", { visibility: "shared" });
    expect(shared.error?.message).toBe(SKILL_SHARE_FOLDER_MESSAGE);
    const refiled = await send<SkillView>(as(member), "/v1/skills/kept", "PATCH", {
      visibility: "shared",
      folderId: open.id,
    });
    expect(refiled.data).toMatchObject({ visibility: "shared", folderId: open.id });
  });

  test("an agent key does not move a skill that was turned off", async () => {
    await makeSkill("paused", { enabled: false });
    const key = (await createApiKey(owner, "pauser")).key;
    expect((await move({ bearer: key }, ["paused", "loose-skill"], open.id)).data.updated).toBe(1);
    expect((await send<SkillView>(as(owner), "/v1/skills/paused")).data.folderId).toBeNull();
    expect((await move(as(owner), ["paused"], open.id)).data.updated).toBe(1);
    expect((await move(as(owner), ["Not A Slug"], open.id)).status).toBe(400);
  });
});

describe("history", () => {
  test("a move that keeps the same readers keeps versions and proposals, one that changes them starts over", async () => {
    await makeSkill("storied");
    await send(as(owner), "/v1/skills/storied", "PATCH", { body: "second" });
    await send(as(owner), "/v1/skills/storied", "PATCH", { body: "third" });
    const before = await versionsOf("storied");
    expect(before).toBeGreaterThan(1);
    const audience = () =>
      db.query<{ audience: number }, []>("SELECT audience FROM knowledge_items WHERE slug = 'storied'").get()?.audience;
    const start = audience();
    const proposal = await send<{ id: string }>(as(member), "/v1/knowledge/proposals", "POST", {
      kind: "skill",
      slug: "storied",
      title: "Storied",
      body: "fourth",
      reason: "Keep it current",
      baseRevision: db
        .query<{ revision: number }, []>("SELECT revision FROM knowledge_items WHERE slug = 'storied'")
        .get()?.revision,
    });
    expect(proposal.status).toBe(201);
    expect((await move(as(owner), ["storied"], open.id)).data.updated).toBe(1);
    expect((await move(as(owner), ["storied"], guides.id)).data.updated).toBe(1);
    expect(audience()).toBe(start);
    expect(await versionsOf("storied")).toBeGreaterThanOrEqual(before);
    expect(
      db
        .query<{ folder: string }, [string]>("SELECT folder_id AS folder FROM knowledge_proposals WHERE id = ?")
        .get(proposal.data.id)?.folder,
    ).toBe(guides.id);
    expect((await move(as(owner), ["storied"], vault.id)).data.updated).toBe(1);
    expect(audience()).not.toBe(start);
    expect(await versionsOf("storied")).toBe(0);
    expect(db.query("SELECT 1 FROM knowledge_proposals WHERE id = ?").get(proposal.data.id)).toBeNull();
    expect((await move(as(owner), ["storied"], payroll.id)).data.updated).toBe(1);
    expect(await versionsOf("storied")).toBe(1);
    expect((await move(as(owner), ["storied"], null)).data.updated).toBe(1);
    expect(await versionsOf("storied")).toBe(0);
  });
});
