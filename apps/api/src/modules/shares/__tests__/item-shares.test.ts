import { beforeAll, beforeEach, expect, test } from "bun:test";
import type {
  ActivityCallView,
  MemoryFolderView,
  MemoryView,
  OpenedShareView,
  Page,
  ShareKind,
  SharePayload,
  ShareView,
  SkillView,
} from "@runelay/shared";
import { openShare, type SealedShare, sealShare, shareAccess } from "@runelay/shared/share-crypto";
import { db } from "@/db/connection";
import { resetRateLimits } from "@/modules/auth/services/rate-limit.service";
import { sweepShares } from "@/modules/shares/services/share.service";
import { withQueryFaultAsync } from "../../../../test/db-fault-helpers";
import { body, call, createApiKey, resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import { ask } from "../../../../test/protection-helpers";
import { createRole, joinTeam, memberIdOf } from "../../../../test/team-helpers";

type ItemKind = Exclude<ShareKind, "secret">;

const MEMORY: SharePayload<"memory"> = {
  name: "Deploy rule",
  description: "How we ship",
  type: "project",
  body: "# Ship\n\nwords-of-the-memory [[other]]",
};
const SKILL: SharePayload<"skill"> = {
  name: "Review",
  description: "",
  body: "words-of-the-skill",
  files: [{ path: "docs/list.md", content: "words-of-the-file" }],
};
const PAYLOADS = { memory: MEMORY, skill: SKILL };
const PATHS = { memory: "/v1/memories", skill: "/v1/skills" };
const KINDS: ItemKind[] = ["memory", "skill"];

let owner: TestAccount;
let member: TestAccount;
let viewer: TestAccount;
let bearer: string;
let sequence = 0;

const newItem = async (kind: ItemKind, account: TestAccount = owner, json: object = {}) => {
  sequence += 1;
  const slug = `${kind}-${sequence}`;
  const created = await ask(account, "POST", PATHS[kind], { ...PAYLOADS[kind], slug, ...json });
  if (created.error) throw new Error(created.error.code);
  return slug;
};

const pathOf = (kind: ItemKind, slug: string) => `${PATHS[kind]}/${slug}/shares`;

const send = (
  account: TestAccount,
  kind: ItemKind,
  slug: string,
  { key: _, ...sealed }: SealedShare,
  json: object = {},
) => ask<ShareView>(account, "POST", pathOf(kind, slug), { ...sealed, ...json });

const sealed = (kind: ItemKind) => sealShare(kind, PAYLOADS[kind]);

const share = async (account: TestAccount, kind: ItemKind, slug: string, json: object = {}) => {
  const link = await sealed(kind);
  const created = await send(account, kind, slug, link, json);
  if (created.error) throw new Error(created.error.code);
  return { ...link, view: created.data };
};

const open = async ({ id, key }: { id: string; key: string }, confirm = true) =>
  call(`/v1/shares/${id}/open`, { method: "POST", json: { access: await shareAccess(key), confirm } });

const isDead = async (link: { id: string; key: string }) => {
  expect(db.query("SELECT 1 FROM item_shares WHERE id = ?").get(link.id)).toBeNull();
  return (await open(link)).status === 404;
};

const linksOf = async (account: TestAccount, kind: ItemKind, slug: string) =>
  (await ask<ShareView[]>(account, "GET", pathOf(kind, slug))).data;

beforeAll(async () => {
  resetDatabase();
  owner = await signUp("Item owner");
  member = await joinTeam(owner, "Item member", "member");
  viewer = await joinTeam(owner, "Item viewer", "viewer");
  bearer = (await createApiKey(owner, "agent")).key;
});

beforeEach(resetRateLimits);

test("a memory and a skill open as the copy that was sealed, without account protection", async () => {
  for (const kind of KINDS) {
    const link = await share(member, kind, await newItem(kind));
    const { data } = await body<OpenedShareView>(await open(link));
    expect(data).toMatchObject({ kind, oneTime: false, expiresAt: link.view.expiresAt });
    expect(data.sealed && (await openShare(link, kind, data.sealed))).toEqual(PAYLOADS[kind]);
  }
});

test("nothing readable of the copy reaches the shares table", async () => {
  for (const kind of KINDS) await share(owner, kind, await newItem(kind));
  const dump = JSON.stringify(db.query("SELECT * FROM item_shares").all());
  for (const text of ["Deploy rule", "words-of", "docs/list"]) expect(dump).not.toContain(text);
});

test("no validity only for memory and skill, and it survives the sweep", async () => {
  for (const kind of KINDS) {
    const slug = await newItem(kind);
    const link = await share(owner, kind, slug, { validity: "none" });
    expect(link.view.expiresAt).toBeNull();
    sweepShares();
    expect((await open(link)).status).toBe(200);
    expect((await linksOf(owner, kind, slug))[0]).toMatchObject({ id: link.id, expiresAt: null, status: "active" });
  }
});

test("one time works the same way", async () => {
  const slug = await newItem("skill");
  const link = await share(owner, "skill", slug, { oneTime: true });
  expect((await body<OpenedShareView>(await open(link, false))).data).toMatchObject({ kind: "skill", sealed: null });
  const race = await Promise.all([open(link), open(link), open(link)]);
  expect(race.filter(({ status }) => status === 200)).toHaveLength(1);
  expect((await linksOf(owner, "skill", slug))[0]?.status).toBe("used");
});

test("who cannot edit or see the item creates nothing", async () => {
  const outsider = await signUp("Outsider");
  for (const kind of KINDS) {
    const slug = await newItem(kind);
    const hidden = await newItem(kind, owner, { visibility: "private" });
    const attempts: [TestAccount, string][] = [
      [viewer, slug],
      [member, hidden],
      [outsider, slug],
    ];
    const seen = [];
    for (const [account, ref] of attempts) seen.push((await send(account, kind, ref, await sealed(kind))).status);
    expect(seen).toEqual([403, 404, 404]);
    expect(await linksOf(owner, kind, slug)).toEqual([]);
  }
});

test("a pinned memory needs the pin permission", async () => {
  const slug = await newItem("memory", owner, { pinned: true });
  expect((await send(member, "memory", slug, await sealed("memory"))).status).toBe(403);
  expect((await send(owner, "memory", slug, await sealed("memory"))).status).toBe(201);
});

test("a key cannot create, list, cancel or import", async () => {
  for (const kind of KINDS) {
    const slug = await newItem(kind);
    const link = await share(owner, kind, slug);
    const { key: _, ...json } = await sealed(kind);
    const importing = { origin: "https://other.example", id: link.id, access: await shareAccess(link.key), kind };
    for (const response of [
      await call(pathOf(kind, slug), { bearer }),
      await call(pathOf(kind, slug), { method: "POST", bearer, json }),
      await call(`${pathOf(kind, slug)}/${link.id}`, { method: "DELETE", bearer }),
      await call("/v1/shares/import", { method: "POST", bearer, json: importing }),
    ])
      expect([response.status, (await body(response)).error?.code]).toEqual([403, "FORBIDDEN"]);
    expect((await open(link)).status).toBe(200);
  }
});

const EDITS: { [Kind in ItemKind]: object[] } = {
  memory: [{ name: "Other" }, { description: "Other" }, { type: "user" }, { body: "new" }],
  skill: [
    { name: "Other" },
    { description: "Other" },
    { body: "new" },
    { files: [{ path: "docs/list.md", content: "new" }] },
    { files: [{ path: "docs/other.md", content: "words-of-the-file" }] },
    { files: [] },
  ],
};

test("an edit of the shared content marks the link as old until it is undone", async () => {
  for (const kind of KINDS) {
    const slug = await newItem(kind);
    const link = await share(owner, kind, slug);
    expect(link.view.outdated).toBe(false);
    for (const edit of EDITS[kind]) {
      expect((await ask(owner, "PATCH", `${PATHS[kind]}/${slug}`, edit)).error).toBeNull();
      expect([edit, (await linksOf(owner, kind, slug))[0]?.outdated]).toEqual([edit, true]);
      await ask(owner, "PATCH", `${PATHS[kind]}/${slug}`, PAYLOADS[kind]);
      expect([edit, (await linksOf(owner, kind, slug))[0]?.outdated]).toEqual([edit, false]);
    }
    expect((await open(link)).status).toBe(200);
  }
});

test("a skill whose files cannot be read gets no link and no wrong old version mark", async () => {
  const slug = await newItem("skill");
  const link = await share(owner, "skill", slug);
  const copy = await sealed("skill");
  const unreadable = <T>(run: () => Promise<T>) =>
    withQueryFaultAsync((sql) => sql.includes("content FROM skill_files"), run);
  const refused = await unreadable(() => send(owner, "skill", slug, copy));
  expect([refused.status, refused.error?.code]).toEqual([500, "STORAGE_FAILED"]);
  expect(db.query("SELECT 1 FROM item_shares WHERE id = ?").get(copy.id)).toBeNull();
  const listed = await unreadable(() => ask(owner, "GET", pathOf("skill", slug)));
  expect([listed.status, listed.error?.code]).toEqual([500, "STORAGE_FAILED"]);
  expect(await linksOf(owner, "skill", slug)).toMatchObject([{ id: link.id, outdated: false }]);
});

test("pin, folder, visibility and turning off do not mark the link as old", async () => {
  const folder = await ask<MemoryFolderView>(owner, "POST", "/v1/memory-folders", { name: "Outdated", color: "blue" });
  const changes: { [Kind in ItemKind]: object[] } = {
    memory: [{ pinned: true }, { folderId: folder.data.id }, { visibility: "private" }],
    skill: [{ enabled: false }, { visibility: "private" }],
  };
  for (const kind of KINDS) {
    const slug = await newItem(kind);
    await share(owner, kind, slug);
    await Bun.sleep(5);
    for (const change of changes[kind]) {
      expect((await ask(owner, "PATCH", `${PATHS[kind]}/${slug}`, change)).error).toBeNull();
      expect([change, (await linksOf(owner, kind, slug))[0]?.outdated]).toEqual([change, false]);
    }
  }
});

test("deleting the item kills the link, also when the name is used again", async () => {
  for (const kind of KINDS) {
    const slug = await newItem(kind);
    const link = await share(owner, kind, slug);
    await ask(owner, "DELETE", `${PATHS[kind]}/${slug}`);
    await ask(owner, "POST", PATHS[kind], { ...PAYLOADS[kind], slug });
    expect(await isDead(link)).toBe(true);
  }
  const slug = await newItem("memory");
  const link = await share(owner, "memory", slug);
  await ask(owner, "POST", "/v1/memories/bulk/delete", { slugs: [slug] });
  expect(await isDead(link)).toBe(true);
});

test("a link dies when its creator stops seeing the item", async () => {
  for (const kind of KINDS) {
    const slug = await newItem(kind);
    const link = await share(member, kind, slug);
    await ask(owner, "PATCH", `${PATHS[kind]}/${slug}`, { visibility: "private" });
    expect(await isDead(link)).toBe(true);
  }
  const bulk = await newItem("memory");
  const byBulk = await share(member, "memory", bulk);
  await ask(owner, "PATCH", "/v1/memories/bulk/visibility", { slugs: [bulk], visibility: "private" });
  expect(await isDead(byBulk)).toBe(true);
});

test("a restricted folder hides, refuses and kills", async () => {
  const folder = await ask<MemoryFolderView>(owner, "POST", "/v1/memory-folders", {
    name: "Board",
    color: "blue",
  });
  const folderId = folder.data.id;
  const before = await newItem("memory", owner, { folderId });
  const restricted = await share(member, "memory", before);
  const access = `/v1/memory-folders/${folderId}/access`;
  expect((await ask(owner, "PATCH", access, { roleIds: ["viewer"] })).status).toBe(200);
  expect(await isDead(restricted)).toBe(true);
  const filed = await newItem("memory", owner, { folderId });
  expect((await send(member, "memory", filed, await sealed("memory"))).status).toBe(404);
  const moved = await newItem("memory");
  const link = await share(member, "memory", moved);
  const mine = await share(owner, "memory", moved);
  expect((await ask(owner, "POST", "/v1/memories/bulk/folder", { slugs: [moved], folderId })).status).toBe(200);
  expect(await isDead(link)).toBe(true);
  expect((await open(mine)).status).toBe(200);
});

test("a link dies when the role loses the permission or the person leaves", async () => {
  const role = (await createRole(owner, "Writers", ["memories.write", "skills.write"])).data;
  const writer = await joinTeam(owner, "Writer", role.id);
  const [memory, skill] = [await newItem("memory"), await newItem("skill")];
  const [first, second] = [await share(writer, "memory", memory), await share(writer, "skill", skill)];
  const changed = await ask(owner, "PATCH", `/v1/organizations/roles/${role.id}`, { permissions: ["skills.write"] });
  expect(changed.status).toBe(200);
  expect(await isDead(first)).toBe(true);
  expect((await open(second)).status).toBe(200);
  await ask(owner, "DELETE", `/v1/organizations/members/${await memberIdOf(owner, writer)}`);
  expect(await isDead(second)).toBe(true);
});

test("the switch turns off the three kinds", async () => {
  const slugs = { memory: await newItem("memory"), skill: await newItem("skill") };
  const links = [await share(owner, "memory", slugs.memory), await share(member, "skill", slugs.skill)];
  expect((await ask(owner, "PATCH", "/v1/settings/sharing", { shareLinks: false })).status).toBe(200);
  for (const link of links) expect(await isDead(link)).toBe(true);
  for (const kind of KINDS)
    expect((await send(owner, kind, slugs[kind], await sealed(kind))).error?.code).toBe("SHARE_LINKS_DISABLED");
  await ask(owner, "PATCH", "/v1/settings/sharing", { shareLinks: true });
});

test("the creator sees their links and who manages roles sees and cancels all", async () => {
  for (const kind of KINDS) {
    const slug = await newItem(kind);
    const [mine, theirs] = [await share(owner, kind, slug), await share(member, kind, slug)];
    expect((await linksOf(member, kind, slug)).map(({ id }) => id)).toEqual([theirs.id]);
    expect(await linksOf(viewer, kind, slug)).toEqual([]);
    expect(await linksOf(owner, kind, slug)).toHaveLength(2);
    expect((await ask(member, "DELETE", `${pathOf(kind, slug)}/${mine.id}`)).status).toBe(404);
    expect((await ask(owner, "DELETE", `${pathOf(kind, slug)}/${theirs.id}`)).status).toBe(200);
    expect(await isDead(theirs)).toBe(true);
  }
});

test("size and number of links have limits", async () => {
  const slug = await newItem("memory");
  const link = await sealed("memory");
  expect((await send(owner, "memory", slug, link, { ciphertext: "A".repeat(820_001) })).status).toBe(400);
  const skill = await newItem("skill");
  expect((await send(owner, "skill", skill, link, { ciphertext: "A".repeat(2_000_000) })).status).toBe(201);
  expect((await send(owner, "skill", skill, link, { ciphertext: "A".repeat(8_000_001) })).status).toBe(400);
  db.query("UPDATE item_shares SET size = 50000000 WHERE id = ?").run(link.id);
  const refused = await send(owner, "memory", slug, await sealed("memory"));
  expect(refused.error?.code).toBe("SHARE_LIMIT_REACHED");
  expect((await send(member, "memory", slug, await sealed("memory"))).status).toBe(201);
  await ask(owner, "DELETE", `${pathOf("skill", skill)}/${link.id}`);
});

test("activity follows who may see the item", async () => {
  const [open_, hidden] = [await newItem("memory"), await newItem("skill", owner, { visibility: "private" })];
  await open(await share(owner, "memory", open_));
  await open(await share(owner, "skill", hidden));
  const callsOf = async (account: TestAccount) =>
    (await ask<Page<ActivityCallView>>(account, "GET", "/v1/activity/calls?limit=100")).data.items.map(
      ({ tool }) => tool,
    );
  const [mine, theirs] = [await callsOf(owner), await callsOf(member)];
  for (const tool of [`share_memory:${open_}`, `open_share:${open_}`]) {
    expect(mine).toContain(tool);
    expect(theirs).toContain(tool);
  }
  for (const tool of [`share_skill:${hidden}`, `open_share:${hidden}`]) {
    expect(mine).toContain(tool);
    expect(theirs).not.toContain(tool);
  }
});

test("the host an item came from is kept from a person and ignored from a key", async () => {
  const receivedFrom = "box.example:8443";
  const [memory, skill] = [
    await newItem("memory", owner, { receivedFrom }),
    await newItem("skill", owner, { receivedFrom }),
  ];
  expect((await ask<MemoryView>(owner, "GET", `/v1/memories/${memory}`)).data.receivedFrom).toBe(receivedFrom);
  expect((await ask<SkillView>(owner, "GET", `/v1/skills/${skill}`)).data.receivedFrom).toBe(receivedFrom);
  const json = { ...MEMORY, slug: "from-a-key", receivedFrom };
  const created = await call("/v1/memories", { method: "POST", bearer, json });
  expect((await body<MemoryView>(created)).data.receivedFrom).toBeNull();
  expect(
    (await ask(owner, "POST", "/v1/memories", { ...json, slug: "bad-host", receivedFrom: "<b>x</b>" })).status,
  ).toBe(400);
});
