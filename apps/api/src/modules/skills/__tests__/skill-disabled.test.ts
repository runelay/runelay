import { afterAll, beforeAll, expect, test } from "bun:test";
import type {
  ImportResultView,
  Page,
  SkillExportView,
  SkillListItemView,
  SkillView,
  SourceView,
} from "@runelay/shared";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import { runAgent, setAgentSettings } from "../../../../test/agent-helpers";
import { connectGateway, textOf } from "../../../../test/gateway-helpers";
import { body, call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { withEnv } from "../../../../test/sources-helpers";

const HIDDEN = ["words-of-description", "words-of-body", "words-of-file", "docs/hidden.md", "Off name"];
const OFF = {
  slug: "off",
  name: "Off name",
  description: "words-of-description",
  body: "words-of-body",
  files: [{ path: "docs/hidden.md", content: "words-of-file" }],
};
const ON = { ...OFF, slug: "on", name: "On name" };

let owner: TestAccount;
let bearer: string;
let caller: GatewayCaller;
const restore = withEnv("RUNELAY_ENABLE_EXECUTE", false);

afterAll(restore);

const byPerson = async <T>(method: string, path: string, json?: object) =>
  body<T>(await call(path, { method, cookie: owner.cookie, ...(json && { json }) }));

const byKey = async <T>(method: string, path: string, json?: object) => {
  const response = await call(path, { method, bearer, ...(json && { json }) });
  const text = await response.clone().text();
  return { status: response.status, text, ...(await body<T>(response)) };
};

const expectRefusal = (error: unknown, text: string) => {
  expect(error).toMatchObject({ code: "SKILL_DISABLED", message: "Esta habilidade está desligada." });
  for (const words of HIDDEN) expect(text).not.toContain(words);
};

const stored = async (slug = "off") => (await byPerson<SkillView>("GET", `/v1/skills/${slug}`)).data;

const linkedSkills = async () => (await byPerson<SourceView>("GET", "/v1/sources/linked")).data.context.skills;

beforeAll(async () => {
  owner = await signUp("Disabled owner");
  await setAgentSettings(owner, { agentItemsVisibility: "shared" });
  const key = await createApiKey(owner, "agent");
  bearer = key.key;
  caller = { organizationId: owner.organizationId, apiKeyId: key.id, viewerId: owner.userId };
  await byPerson("POST", "/v1/skills", { ...OFF, enabled: false });
  await byPerson("POST", "/v1/skills", ON);
  await byPerson("POST", "/v1/sources", {
    name: "linked",
    config: { kind: "mcp", transport: "http", url: "https://linked.example/mcp" },
  });
  await byPerson("POST", "/v1/sources/bulk/context", { names: ["linked"], skills: ["off", "on"] });
});

test("a person still reads, edits and turns a skill off and on", async () => {
  expect(await stored()).toMatchObject({ ...OFF, files: [{ path: "docs/hidden.md" }], enabled: false });
  expect((await byPerson<{ content: string }>("GET", "/v1/skills/off/files?path=docs/hidden.md")).data.content).toBe(
    "words-of-file",
  );
  for (const enabled of [true, false])
    expect((await byPerson<SkillView>("PATCH", "/v1/skills/off", { enabled })).data.enabled).toBe(enabled);
  const listed = await byPerson<Page<SkillListItemView>>("GET", "/v1/skills?enabled=false");
  expect(listed.data.items.map(({ slug }) => slug)).toEqual(["off"]);
  expect((await byPerson<SkillExportView[]>("POST", "/v1/skills/export", { slugs: ["off"] })).data).toHaveLength(1);
});

test("an API key cannot read, change or turn on a skill that is off", async () => {
  const before = await stored();
  for (const [method, path, json] of [
    ["GET", "/v1/skills/off"],
    ["GET", "/v1/skills/off/files?path=docs/hidden.md"],
    ["GET", "/v1/skills/off/files?path=missing.md"],
    ["PATCH", "/v1/skills/off", { enabled: true }],
    ["PATCH", "/v1/skills/off", { body: "changed" }],
    ["PATCH", "/v1/skills/off", { visibility: "shared" }],
  ] as const) {
    const { status, error, text } = await byKey(method, path, json);
    expect(status).toBe(403);
    expectRefusal(error, text);
  }
  expect(await stored()).toEqual(before);
  expect((await byKey<SkillView>("GET", "/v1/skills/on")).data.body).toBe("words-of-body");
});

test("lists and exports for an API key leave the skill out, also when asked for it", async () => {
  for (const query of ["", "?enabled=false", "?query=words"]) {
    const { data } = await byKey<Page<SkillListItemView>>("GET", `/v1/skills${query}`);
    const expected = query === "?enabled=false" ? [] : ["on"];
    expect([data.items.map(({ slug }) => slug), data.total]).toEqual([expected, expected.length]);
  }
  const exported = await byKey<SkillExportView[]>("POST", "/v1/skills/export", { slugs: ["off", "on"] });
  expect(exported.data.map(({ slug }) => slug)).toEqual(["on"]);
});

test("the skill tools refuse it inside execute and through MCP", async () => {
  const before = await stored();
  const inputs = [
    ["read_skill", { slug: "off" }],
    ["read_skill_file", { slug: "off", path: "docs/hidden.md" }],
    ["write_skill", { slug: "off", body: "changed" }],
    ["write_skill_file", { slug: "off", path: "new.md", content: "changed" }],
  ] as const;
  const client = await connectGateway(bearer);
  for (const [tool, input] of inputs) {
    const result = await runAgent(caller, `runelay.${tool}(${JSON.stringify(input)})`);
    expectRefusal(result.error, JSON.stringify(result));
    const answered = await client.callTool({ name: tool, arguments: input });
    expect(answered.isError).toBe(true);
    const text = textOf(answered);
    expect(text).toContain("SKILL_DISABLED");
    for (const words of HIDDEN) expect(text).not.toContain(words);
  }
  const read = textOf(await client.callTool({ name: "read_skill", arguments: { slug: "on" } }));
  expect(read).toContain("words-of-body");
  await client.close();
  expect(await stored()).toEqual(before);
});

test("search, brief and connections do not name it to an agent, and the panel still shows the link", async () => {
  const client = await connectGateway(bearer);
  const connections = await runAgent(caller, "runelay.list_connections({})");
  for (const text of [
    (await byKey("GET", "/v1/context/search?query=words")).text,
    (await byKey("GET", "/v1/context/brief")).text,
    (await byKey("GET", "/v1/sources")).text,
    (await byKey("GET", "/v1/sources/linked")).text,
    JSON.stringify(connections),
    textOf(await client.callTool({ name: "list_connections", arguments: {} })),
    textOf(await client.callTool({ name: "search_context", arguments: { query: "words" } })),
  ]) {
    expect(text).toMatch(/\bon\b/);
    expect(text).not.toMatch(/\boff\b|Off name/i);
  }
  await client.close();
  expect(await linkedSkills()).toEqual(["off", "on"]);
});

test("an API key that replaces the links of a connection keeps the ones it cannot see", async () => {
  const link = (json: object) => byKey("POST", "/v1/sources/bulk/context", { names: ["linked"], ...json });
  await link({ mode: "replace", skills: [] });
  expect(await linkedSkills()).toEqual(["off"]);
  await link({ mode: "remove", skills: ["off"] });
  await link({ mode: "add", skills: ["on"] });
  expect(await linkedSkills()).toEqual(["off", "on"]);
  await byPerson("POST", "/v1/sources/bulk/context", { names: ["linked"], mode: "replace", skills: ["on"] });
  expect(await linkedSkills()).toEqual(["on"]);
  await link({ mode: "add", skills: ["off"] });
  expect(await linkedSkills()).toEqual(["on"]);
});

test("the sync never overwrites or turns on a skill that is off, and still sends the others", async () => {
  const before = await stored();
  const updatedAt = new Date(Date.now() + 60_000).toISOString();
  const push = (skills: object[]) => byKey<ImportResultView>("POST", "/v1/skills/import", { skills });
  const pushed = await push([
    { ...OFF, body: "local edit", enabled: true, updatedAt },
    { ...ON, body: "local edit", enabled: true, updatedAt },
  ]);
  expect(pushed.data).toMatchObject({ written: 1, skipped: ["off"], unchanged: [] });
  expect((await push([{ ...OFF, enabled: true }])).data.skipped).toEqual(["off"]);
  expect(await stored()).toEqual(before);
  expect((await stored("on")).body).toBe("local edit");
  const restored = await byPerson<ImportResultView>("POST", "/v1/skills/import", {
    skills: [{ ...OFF, body: "by a person", enabled: true, updatedAt }],
  });
  expect(restored.data).toMatchObject({ written: 1, skipped: [] });
  expect(await stored()).toMatchObject({ body: "by a person", enabled: true });
});
