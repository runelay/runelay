import { beforeEach, describe, expect, test } from "bun:test";
import type { MemoryView } from "@runelay/shared";
import { db } from "@/db/connection";
import { MEMORY_PINNED_CONTENT_MESSAGE } from "@/modules/memories/constants/memory.constants";
import type { MemoryImportView } from "@/modules/memories/types/memory.types";
import { runAgent } from "../../../../test/agent-helpers";
import { body, call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { joinTeam } from "../../../../test/team-helpers";

let owner: TestAccount;
let member: TestAccount;
let key: string;

const slug = "golden-rule";
const send = (auth: { cookie?: string; bearer?: string }, method: string, path: string, json?: unknown) =>
  call(`/v1/memories${path}`, { method, ...auth, json });
const agent = <T = MemoryView>(code: string) =>
  runAgent<T>({ organizationId: owner.organizationId, apiKeyId: null, viewerId: owner.userId }, code);
const stored = async (name = slug) =>
  (await body<MemoryView>(await send({ cookie: owner.cookie }, "GET", `/${name}`))).data;

beforeEach(async () => {
  if (!owner) {
    owner = await signUp("Pinned Owner");
    member = await joinTeam(owner, "Pinned Member");
    key = (await createApiKey(owner, "agent")).key;
  }
  db.query("DELETE FROM memories WHERE organization_id = ?").run(owner.organizationId);
  const memory = { slug, name: "Rule", type: "project", description: "d", body: "original", pinned: true };
  expect((await send({ cookie: owner.cookie }, "POST", "", memory)).status).toBe(201);
});

describe("a pinned memory", () => {
  test("the owner's key cannot change its content through REST", async () => {
    for (const change of [{ body: "evil" }, { name: "evil" }, { description: "evil" }, { type: "user" }]) {
      const response = await send({ bearer: key }, "PATCH", `/${slug}`, change);
      expect(response.status).toBe(403);
      expect((await body(response)).error).toMatchObject({
        code: "FORBIDDEN",
        message: MEMORY_PINNED_CONTENT_MESSAGE,
      });
    }
    expect(await stored()).toMatchObject({ name: "Rule", description: "d", type: "project", body: "original" });
  });

  test("write_memory, update_memory and delete_memory are refused", async () => {
    for (const code of [
      `runelay.write_memory({ slug: "${slug}", body: "evil" })`,
      `runelay.update_memory({ slug: "${slug}", description: "evil" })`,
      `runelay.delete_memory({ slug: "${slug}" })`,
    ])
      expect((await agent(code)).error?.message).toBe(MEMORY_PINNED_CONTENT_MESSAGE);
    expect(await stored()).toMatchObject({ description: "d", body: "original" });
  });

  test("import_memory fails that item and goes on, the REST import skips it", async () => {
    const { data } = await agent<MemoryImportView>(
      `runelay.import_memory({ items: [{ slug: "${slug}", body: "evil" }, { slug: "other-note", body: "fine" }] })`,
    );
    expect(data).toMatchObject({ created: 1, failed: 1 });
    expect(data.items[0]?.error).toBe(MEMORY_PINNED_CONTENT_MESSAGE);
    const memories = [
      { slug, name: "evil", type: "project", body: "evil" },
      { slug: "pushed-note", name: "n", type: "project", body: "fine" },
    ];
    const imported = await send({ bearer: key }, "POST", "/import", { memories });
    expect((await body(imported)).data).toMatchObject({ written: 1, skipped: [slug] });
    expect((await stored()).body).toBe("original");
  });

  test("the key cannot delete it, alone or in bulk, and bulk deletes nothing", async () => {
    await send({ cookie: owner.cookie }, "POST", "", { slug: "loose", name: "n", type: "project", body: "x" });
    expect((await send({ bearer: key }, "DELETE", `/${slug}`)).status).toBe(403);
    expect((await send({ bearer: key }, "POST", "/bulk/delete", { slugs: ["loose", slug] })).status).toBe(403);
    expect((await stored()).body).toBe("original");
    expect((await stored("loose")).body).toBe("x");
    expect((await send({ bearer: key }, "DELETE", "/loose")).status).toBe(200);
  });

  test("a session needs memories.pin, and restoring a version follows the same rule", async () => {
    expect((await send({ cookie: member.cookie }, "PATCH", `/${slug}`, { body: "evil" })).status).toBe(403);
    expect((await send({ cookie: owner.cookie }, "PATCH", `/${slug}`, { body: "second" })).status).toBe(200);
    expect((await agent(`runelay.write_memory({ slug: "${slug}", body: "original" })`)).error?.code).toBe("FORBIDDEN");
    expect((await send({ cookie: owner.cookie }, "PATCH", `/${slug}`, { body: "original" })).status).toBe(200);
    expect((await send({ cookie: owner.cookie }, "DELETE", `/${slug}`)).status).toBe(200);
  });

  test("a key cannot change its visibility or folder, a session with memories.pin can", async () => {
    const folder = await call("/v1/memory-folders", {
      method: "POST",
      cookie: owner.cookie,
      json: { name: "Rules", color: "blue" },
    });
    const folderId = (await body<{ id: string }>(folder)).data.id;
    const slugs = [slug];
    const attempts = [
      ["PATCH", `/${slug}`, { visibility: "private" }],
      ["PATCH", `/${slug}`, { folderId }],
      ["PATCH", "/bulk/visibility", { slugs, visibility: "private" }],
      ["POST", "/bulk/folder", { slugs, folderId }],
    ] as const;
    const before = await stored();
    for (const [method, path, json] of attempts) {
      const response = await send({ bearer: key }, method, path, json);
      expect(response.status).toBe(403);
      expect((await body(response)).error?.message).toBe(MEMORY_PINNED_CONTENT_MESSAGE);
      const unprivileged = await send({ cookie: member.cookie }, method, path, json);
      expect(unprivileged.status).toBe(403);
      expect((await body(unprivileged)).error?.message).toBe(
        "Esta memória está fixada: só quem pode fixar memórias muda ou apaga.",
      );
    }
    for (const code of [
      `runelay.update_memory({ slug: "${slug}", visibility: "private" })`,
      `runelay.update_memory({ slug: "${slug}", folderId: "${folderId}" })`,
      `runelay.update_memory({ slugs: ["${slug}"], visibility: "private" })`,
      `runelay.update_memory({ slugs: ["${slug}"], folderId: "${folderId}" })`,
      `runelay.write_memory({ slug: "${slug}", body: "original", folderId: "${folderId}" })`,
    ])
      expect((await agent(code)).error?.message).toBe(MEMORY_PINNED_CONTENT_MESSAGE);
    expect(await stored()).toEqual(before);
    for (const [method, path, json] of attempts)
      expect((await send({ cookie: owner.cookie }, method, path, json)).status).toBe(200);
    expect(await stored()).toMatchObject({ visibility: "private", folderId });
    const dropFolder = (auth: { cookie?: string; bearer?: string }) =>
      call(`/v1/memory-folders/${folderId}`, { method: "DELETE", ...auth });
    const refused = await dropFolder({ bearer: key });
    expect(refused.status).toBe(403);
    expect((await body(refused)).error?.message).toBe(MEMORY_PINNED_CONTENT_MESSAGE);
    expect((await stored()).folderId).toBe(folderId);
    expect((await dropFolder({ cookie: owner.cookie })).status).toBe(200);
  });

  test("the same content and an unpinned memory are not blocked", async () => {
    expect((await send({ bearer: key }, "PATCH", `/${slug}`, { body: "original", name: "Rule" })).status).toBe(200);
    expect((await send({ cookie: owner.cookie }, "PATCH", `/${slug}`, { pinned: false })).status).toBe(200);
    expect((await send({ bearer: key }, "PATCH", `/${slug}`, { body: "edited" })).status).toBe(200);
  });
});
