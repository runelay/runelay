import { afterAll, beforeEach, expect, test } from "bun:test";
import { runCode } from "@/modules/gateway/services/execute.service";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import { folderImageTransport } from "@/modules/memory-folders/services/folder-image.service";
import { guardedFetch } from "@/modules/sources/utils/guarded-fetch";
import { setAgentSettings } from "../../../../test/agent-helpers";
import { call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { joinTeam } from "../../../../test/team-helpers";

type Outcome<T> = { data: T; error: { code: string; message: string } | null };
type Folder = { id: string; name: string; parentId: string | null; image: string | null };

const PNG = Buffer.from("\x89PNG\r\n\x1a\nrest", "latin1");
const JPEG = "data:image/jpeg;base64,/9j/4AAQ";

let owner: TestAccount;
let caller: GatewayCaller;

const callerOf = async (account: TestAccount): Promise<GatewayCaller> => {
  const key = await createApiKey(account, "bots");
  return { organizationId: account.organizationId, apiKeyId: key.id, viewerId: account.userId };
};

const run = async <T>(method: string, args: unknown = {}, as = caller) => {
  const output = await runCode(as, `return await runelay.${method}(${JSON.stringify(args)});`, { allowWrites: true });
  expect(output.error).toBeNull();
  return output.data?.result as Outcome<T>;
};

const write = (agent: string, slug: string, body: string) =>
  run<{ slug: string; similar?: { slug: string }[] }>("write_memory", { agent, slug, body });

const search = async (args: Record<string, unknown>) => {
  const hits = await run<{ slug: string }[]>("search_context", args);
  return hits.data.map(({ slug }) => slug).sort();
};

const folders = async () => (await run<Folder[]>("list_folders")).data;

beforeEach(async () => {
  owner = await signUp("Bots Owner");
  await setAgentSettings(owner, { agentItemsVisibility: "shared" });
  caller = await callerOf(owner);
});

afterAll(() => {
  folderImageTransport.fetch = guardedFetch;
});

test("bots on one connection keep their memories apart", async () => {
  await run("write_memory", { slug: "general", body: "zebrafonte for everyone" });
  await run("create_folder", { name: "Grok" });
  expect((await write("Grok/QA", "tone", "zebrafonte of QA")).data.slug).toBe("grok-qa-tone");
  const boss = await write("grok / Boss", "tone", "zebrafonte of Boss");
  expect(boss.data.slug).toBe("grok-boss-tone");
  expect(boss.data.similar?.map(({ slug }) => slug)).not.toContain("grok-qa-tone");
  expect((await write("OpenBot/QA", "tone", "zebrafonte of the other QA")).data.slug).toBe("openbot-qa-tone");
  expect((await write("GROK/qá", "tone", "zebrafonte of QA, again")).data.slug).toBe("grok-qa-tone");
  expect((await write("Davi", "tone", "zebrafonte of Davi")).data.slug).toBe("davi-tone");

  const all = await folders();
  const paths = all
    .filter(({ parentId }) => parentId)
    .map((item) => {
      const root = all.find(({ id }) => id === item.parentId);
      return `${root?.name}/${item.name}`;
    });
  expect(paths.sort()).toEqual(["Agentes/Davi", "Grok/Boss", "Grok/QA", "OpenBot/QA"]);

  expect(await search({ query: "zebrafonte", agent: "Grok/QA" })).toEqual(["general", "grok-qa-tone"]);
  expect(await search({ query: "*", agent: "Grok/Boss" })).toEqual(["grok-boss-tone"]);
  expect(await search({ query: "*", agent: "Grok/New" })).toEqual([]);
  expect(await search({ query: "zebrafonte" })).toHaveLength(5);
});

test("a bot adopts a folder that already has its name", async () => {
  const root = await run<Folder>("create_folder", { name: "Grok" });
  const own = await run<Folder>("create_folder", { name: "QA", parentId: root.data.id });
  await run("write_memory", { slug: "by-hand", body: "zebrafonte by hand", folder: "QA" });
  expect(await search({ query: "zebrafonte", agent: "Grok/Boss" })).toEqual(["by-hand"]);
  expect((await write("Grok/QA", "tone", "zebrafonte of QA")).data.slug).toBe("grok-qa-tone");
  expect((await folders()).map(({ id }) => id).sort()).toEqual([root.data.id, own.data.id].sort());
  expect(await search({ query: "zebrafonte", agent: "Grok/Boss" })).toEqual([]);
  expect(await search({ query: "zebrafonte", agent: "Grok/QA" })).toEqual(["by-hand", "grok-qa-tone"]);
});

test("a bot never takes over a memory outside its folder", async () => {
  await run("write_memory", { slug: "davi-rule", body: "of the team" });
  expect((await write("Davi", "rule", "x")).error?.code).toBe("ALREADY_EXISTS");
  expect((await run<{ body: string }>("read_memory", { slug: "davi-rule" })).data.body).toBe("of the team");
  for (const args of [
    { slug: "x", body: "x", agent: "Davi", folder: "Other" },
    { slug: "x", body: "x", agent: "***" },
    { slug: "x", body: "x", agent: "a/b/c" },
    { slug: "x".repeat(120), body: "x", agent: "Davi" },
  ]) {
    expect((await run("write_memory", args)).error?.code).toBe("INVALID_INPUT");
  }
  expect((await run("search_context", { query: "x", agent: "Davi", folder: "Other" })).error?.code).toBe(
    "INVALID_INPUT",
  );
  expect(await folders()).toEqual([]);
  const imported = await run<{ items: { slug: string; status: string }[] }>("import_memory", {
    items: [
      { slug: "note", body: "x", agent: "Lia" },
      { slug: "rule", body: "x", agent: "Davi" },
    ],
  });
  expect(imported.data.items.map(({ slug, status }) => [slug, status])).toEqual([
    ["lia-note", "created"],
    ["davi-rule", "failed"],
  ]);
});

test("a bot without permission creates no folder", async () => {
  const created = await call("/v1/organizations/roles", {
    method: "POST",
    cookie: owner.cookie,
    json: { name: "Writer", icon: "user", color: "blue", permissions: ["memories.write"] },
  });
  const role = (await created.json()) as Outcome<{ id: string }>;
  const member = await callerOf(await joinTeam(owner, "Bots Writer", role.data.id));
  const refused = await run("write_memory", { slug: "x", body: "x", agent: "Davi" }, member);
  expect(refused.error?.code).toBe("FORBIDDEN");
  expect((await run("create_folder", { name: "X", image: "https://cdn.example.com/a.png" }, member)).error?.code).toBe(
    "FORBIDDEN",
  );
  expect(await folders()).toEqual([]);
});

test("a folder takes a picture from a link or a data URL", async () => {
  const requested: string[] = [];
  folderImageTransport.fetch = async (input) => {
    requested.push(String(input));
    if (String(input).endsWith("/grok.png")) return new Response(PNG);
    if (String(input).endsWith("/page")) return new Response("<svg onload=alert(1)>");
    if (String(input).endsWith("/large.png")) return new Response(Buffer.concat([PNG, Buffer.alloc(512 * 1024)]));
    return new Response(null, { status: 404 });
  };
  const created = await run<Folder>("create_folder", { name: "Grok", image: "https://cdn.example.com/grok.png" });
  const path = created.data.image ?? "";
  expect(path).toStartWith(`/v1/memory-folders/${created.data.id}/image?v=`);
  const served = await call(path, { cookie: owner.cookie });
  expect(served.headers.get("content-type")).toBe("image/png");
  expect(served.headers.get("cache-control")).toContain("private");
  expect(served.headers.get("x-content-type-options")).toBe("nosniff");
  expect(Buffer.from(await served.arrayBuffer())).toEqual(PNG);
  const stranger = await signUp("Stranger");
  expect((await call(path, { cookie: stranger.cookie })).status).toBe(404);
  expect((await call(path)).status).toBe(401);

  const update = (image: string | null) => run<Folder>("update_folder", { folder: "Grok", image });
  for (const image of [
    "https://cdn.example.com/page",
    "https://cdn.example.com/large.png",
    "https://cdn.example.com/missing.png",
    "http://cdn.example.com/grok.png",
    "data:image/svg+xml;base64,PHN2Zz4=",
    "data:image/png;base64,PHN2Zz4=",
  ]) {
    expect((await update(image)).error?.code).toBe("INVALID_INPUT");
  }
  expect(requested).toHaveLength(4);
  expect((await call(path, { cookie: owner.cookie })).status).toBe(200);

  expect((await update(JPEG)).data.image).toBeString();
  expect((await run<Folder>("update_folder", { folder: "Grok", name: "xAI" })).data.image).toBeString();
  expect((await run<Folder>("update_folder", { folder: "xAI", image: null })).data.image).toBeNull();
  expect((await call(path, { cookie: owner.cookie })).status).toBe(404);
});

test("a picture link never reaches the internal network", async () => {
  folderImageTransport.fetch = guardedFetch;
  const refused = await run("create_folder", { name: "Internal", image: "https://127.0.0.1/a.png" });
  expect(refused.error?.code).toBe("INVALID_INPUT");
  expect(await folders()).toEqual([]);
});

test("the panel creates and edits a folder with a picture", async () => {
  const send = async (path: string, method: string, json: unknown) =>
    (await (await call(path, { method, cookie: owner.cookie, json })).json()) as Outcome<Folder>;
  const created = await send("/v1/memory-folders", "POST", { name: "Panel", color: "blue", image: JPEG });
  expect(created.data.image).toBeString();
  const cleared = await send(`/v1/memory-folders/${created.data.id}`, "PATCH", { image: null });
  expect(cleared.data.image).toBeNull();
});
