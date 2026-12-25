import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import type { ImportResultView, MemoryView, SkillView } from "@runelay/shared";
import { db } from "@/db/connection";
import { TOOL_DESCRIPTIONS } from "@/modules/gateway/constants/gateway.constants";
import type { MemoryImportView } from "@/modules/memories/types/memory.types";
import { runAgent, setAgentSettings } from "../../../../test/agent-helpers";
import { connectGateway, textOf } from "../../../../test/gateway-helpers";
import { body, call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { withEnv } from "../../../../test/sources-helpers";
import { joinTeam } from "../../../../test/team-helpers";

type Auth = { cookie?: string; bearer?: string };

let owner: TestAccount;
let member: TestAccount;
let ownerKey: string;
let memberKey: string;

const send = async <T>(auth: Auth, method: string, path: string, json?: unknown) => {
  const response = await call(`/v1${path}`, { method, ...auth, json });
  return { status: response.status, ...(await body<T>(response)) };
};
const session = () => ({ cookie: owner.cookie });
const key = () => ({ bearer: ownerKey });
const memory = (slug: string, extra: Record<string, unknown> = {}) => ({
  slug,
  name: slug,
  type: "project",
  body: "x",
  ...extra,
});
const skill = (slug: string, extra: Record<string, unknown> = {}) => ({ slug, name: slug, body: "x", ...extra });
const agent = <T>(code: string, account = owner) =>
  runAgent<T>({ organizationId: owner.organizationId, apiKeyId: null, viewerId: account.userId }, code);
const visibilityOf = async (kind: "memories" | "skills", slug: string) =>
  (await send<{ visibility: string } | null>(session(), "GET", `/${kind}/${slug}`)).data?.visibility ?? null;

beforeAll(async () => {
  owner = await signUp("Visibility Owner");
  member = await joinTeam(owner, "Visibility Member");
  ownerKey = (await createApiKey(owner, "agent")).key;
  memberKey = (await createApiKey(member, "agent")).key;
});

beforeEach(async () => {
  for (const table of ["memories", "skills", "member_agent_settings"])
    db.query(`DELETE FROM ${table} WHERE organization_id = ?`).run(owner.organizationId);
});

describe("what a key creates starts private", () => {
  test("through REST, with the visibility in the response", async () => {
    const created = await send<MemoryView>(key(), "POST", "/memories", memory("agent-note"));
    expect([created.status, created.data.visibility]).toEqual([201, "private"]);
    const made = await send<SkillView>(key(), "POST", "/skills", skill("agent-flow"));
    expect([made.status, made.data.visibility]).toEqual([201, "private"]);
    for (const path of ["/upload", "/upload/private"]) {
      const slug = `doc${path.replaceAll("/", "-")}`;
      const uploaded = await send<SkillView>(key(), "POST", `/skills${path}`, { filename: `${slug}.md`, content: "x" });
      expect([uploaded.status, uploaded.data.visibility]).toEqual([201, "private"]);
    }
    expect((await send({ cookie: member.cookie }, "GET", "/memories/agent-note")).status).toBe(404);
    expect((await send({ cookie: member.cookie }, "GET", "/skills/agent-flow")).status).toBe(404);
  });

  test("through MCP tools and execute", async () => {
    const restore = withEnv("RUNELAY_ENABLE_EXECUTE", false);
    const client = await connectGateway(ownerKey);
    const written = await client.callTool({ name: "write_memory", arguments: { slug: "mcp-note", body: "x" } });
    expect(JSON.parse(textOf(written)).visibility).toBe("private");
    const flow = await client.callTool({ name: "write_skill", arguments: { slug: "mcp-flow", body: "x" } });
    expect(JSON.parse(textOf(flow)).visibility).toBe("private");
    await client.close();
    restore();
    expect((await agent<MemoryView>(`runelay.write_memory({ slug: "code-note", body: "x" })`)).data.visibility).toBe(
      "private",
    );
    const imported = await agent<MemoryImportView>(
      `runelay.import_memory({ items: [{ slug: "bulk-note", body: "x" }] })`,
    );
    expect(imported.data.created).toBe(1);
    expect(await visibilityOf("memories", "bulk-note")).toBe("private");
  });

  test("through an import, which reports what was left private", async () => {
    await send(session(), "POST", "/memories", memory("team-note"));
    const memories = await send<ImportResultView>(key(), "POST", "/memories/import", {
      memories: [
        memory("team-note", { body: "newer" }),
        memory("pushed-note"),
        memory("mine", { visibility: "private" }),
      ],
    });
    expect(memories.data).toMatchObject({ written: 3, keptPrivate: ["pushed-note"] });
    expect(await visibilityOf("memories", "pushed-note")).toBe("private");
    expect(await visibilityOf("memories", "team-note")).toBe("shared");
    const skills = await send<ImportResultView>(key(), "POST", "/skills/import", { skills: [skill("pushed-flow")] });
    expect(skills.data.keptPrivate).toEqual(["pushed-flow"]);
    expect(await visibilityOf("skills", "pushed-flow")).toBe("private");
    const again = await send<ImportResultView>(key(), "POST", "/skills/import", { skills: [skill("pushed-flow")] });
    expect(again.data).toEqual({ imported: 1, written: 0, skipped: [], unchanged: ["pushed-flow"] });
  });

  test("a session keeps creating shared items", async () => {
    await send(session(), "POST", "/memories", memory("panel-note"));
    const imported = await send<ImportResultView>(session(), "POST", "/memories/import", {
      memories: [memory("panel-import")],
    });
    expect(imported.data.keptPrivate).toBeUndefined();
    expect(await visibilityOf("memories", "panel-note")).toBe("shared");
    expect(await visibilityOf("memories", "panel-import")).toBe("shared");
  });
});

describe("a key cannot share while the setting is private", () => {
  const shared = { visibility: "shared" };

  test("an explicit shared on create is refused and nothing is written", async () => {
    const requests: [string, unknown][] = [
      ["/memories", memory("asked", shared)],
      ["/memories/import", { memories: [memory("quiet"), memory("asked", shared)] }],
      ["/skills", skill("asked", shared)],
      ["/skills/import", { skills: [skill("quiet"), skill("asked", shared)] }],
      ["/skills/github/install-many", { source: "acme/skills", skills: ["asked"], ...shared }],
    ];
    for (const [path, json] of requests) {
      const refused = await send(key(), "POST", path, json);
      expect([path, refused.status, refused.error?.code]).toEqual([path, 403, "AGENT_SHARING_DISABLED"]);
      expect(refused.error?.message).toContain("Configurações > Preferências");
    }
    for (const kind of ["memories", "skills"] as const)
      for (const slug of ["asked", "quiet"]) expect(await visibilityOf(kind, slug)).toBeNull();
  });

  test("a private item is not opened through REST, MCP or in bulk", async () => {
    await send(key(), "POST", "/memories", memory("mine"));
    await send(key(), "POST", "/skills", skill("mine"));
    const refusals = [
      await send(key(), "PATCH", "/memories/mine", shared),
      await send(key(), "PATCH", "/memories/bulk/visibility", { slugs: ["mine"], ...shared }),
      await send(key(), "PATCH", "/skills/mine", shared),
      await agent(`runelay.write_memory({ slug: "mine", body: "x", visibility: "shared" })`),
      await agent(`runelay.update_memory({ slug: "mine", visibility: "shared" })`),
      await agent(`runelay.update_memory({ slugs: ["mine"], visibility: "shared" })`),
      await agent(`runelay.write_skill({ slug: "mine", body: "x", visibility: "shared" })`),
    ];
    expect(refusals.map(({ error }) => error?.code)).toEqual(Array(7).fill("AGENT_SHARING_DISABLED"));
    const imported = await agent<MemoryImportView>(
      `runelay.import_memory({ items: [{ slug: "mine", body: "y", visibility: "shared" }, { slug: "fine", body: "x" }] })`,
    );
    expect(imported.data).toMatchObject({ created: 1, failed: 1 });
    for (const kind of ["memories", "skills"] as const) expect(await visibilityOf(kind, "mine")).toBe("private");
    expect((await send(session(), "PATCH", "/memories/mine", shared)).status).toBe(200);
    expect((await send(session(), "PATCH", "/skills/mine", shared)).status).toBe(200);
  });

  test("a shared item stays editable, and repeating its visibility is not a change", async () => {
    await send(session(), "POST", "/memories", memory("team"));
    await send(session(), "POST", "/skills", skill("team"));
    expect((await send(key(), "PATCH", "/memories/team", { body: "new", ...shared })).status).toBe(200);
    expect((await agent(`runelay.write_memory({ slug: "team", body: "newer" })`)).error).toBeNull();
    expect((await agent(`runelay.write_skill({ slug: "team", body: "newer" })`)).error).toBeNull();
    expect((await send(key(), "POST", "/memories/import", { memories: [memory("team", shared)] })).status).toBe(200);
    for (const kind of ["memories", "skills"] as const) expect(await visibilityOf(kind, "team")).toBe("shared");
  });
});

test("the setting opens it for that member only", async () => {
  await setAgentSettings(owner, { agentItemsVisibility: "shared" });
  expect((await send<MemoryView>(key(), "POST", "/memories", memory("open-a"))).data.visibility).toBe("shared");
  const asked = await send<SkillView>(key(), "POST", "/skills", skill("open-b", { visibility: "shared" }));
  expect(asked.data.visibility).toBe("shared");
  const imported = await send<ImportResultView>(key(), "POST", "/memories/import", { memories: [memory("open-c")] });
  expect(imported.data.keptPrivate).toBeUndefined();
  expect(await visibilityOf("memories", "open-c")).toBe("shared");
  const theirs = await send<MemoryView>({ bearer: memberKey }, "POST", "/memories", memory("member-a"));
  expect(theirs.data.visibility).toBe("private");
  const refused = await send({ bearer: memberKey }, "POST", "/memories", memory("member-b", { visibility: "shared" }));
  expect(refused.error?.code).toBe("AGENT_SHARING_DISABLED");
});

test("the tool descriptions say new items start private", () => {
  for (const name of ["writeMemory", "importMemory", "writeSkill"] as const)
    expect(TOOL_DESCRIPTIONS[name]).toContain("start private");
});
