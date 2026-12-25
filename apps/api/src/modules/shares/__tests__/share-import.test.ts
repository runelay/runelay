import { afterEach, beforeAll, beforeEach, expect, spyOn, test } from "bun:test";
import type { MemoryView, OpenedShareView, SecretView, SharePayload, SkillView } from "@runelay/shared";
import { openShare, sealShare, shareAccess } from "@runelay/shared/share-crypto";
import { importedItem } from "@runelay/shared/share-import";
import { app } from "@/app";
import { env } from "@/config/env";
import { resetRateLimits } from "@/modules/auth/services/rate-limit.service";
import { dnsResolver } from "@/modules/sources/utils/private-address";
import { body, call, createApiKey, resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import { ask } from "../../../../test/protection-helpers";
import { withEnv } from "../../../../test/sources-helpers";
import { joinTeam } from "../../../../test/team-helpers";

const REMOTE = "https://93.184.215.14";
const MEMORY: SharePayload<"memory"> = { name: "Regra Única", description: "d", type: "project", body: "corpo" };
const ANSWER = { kind: "memory", oneTime: false, expiresAt: null, sealed: null } as const;
const SEALED = { ciphertext: "A".repeat(40), nonce: "B".repeat(16) };
const UNREACHABLE = [502, "SHARE_UNREACHABLE"];

const realFetch = globalThis.fetch;

let sender: TestAccount;
let person: TestAccount;
let viewer: TestAccount;
let sent: { url: string; init: RequestInit | undefined }[] = [];

const answerWith = (answer: (path: string, init?: RequestInit) => Response | Promise<Response>) => {
  sent = [];
  globalThis.fetch = Object.assign(
    async (input: string | URL | Request, init?: RequestInit) => {
      sent.push({ url: String(input), init });
      return answer(new URL(String(input)).pathname, init);
    },
    { preconnect: realFetch.preconnect },
  );
};

const answerJson = (data: unknown, status = 200) =>
  answerWith(() => Response.json(status === 200 ? { data, error: null } : data, { status }));

const throughRemote = () => answerWith((path, init) => app.request(path, init));

const bring = (json: Record<string, unknown>, account = person) =>
  ask<OpenedShareView>(account, "POST", "/v1/shares/import", {
    origin: REMOTE,
    id: "a".repeat(22),
    access: "b".repeat(43),
    kind: "memory",
    ...json,
  });

const outcome = async (json: Record<string, unknown>, account = person) => {
  const { status, error } = await bring(json, account);
  return [status, error?.code];
};

const shareMemory = async (options: object = {}) => {
  const slug = `sent-${crypto.randomUUID()}`;
  await ask(sender, "POST", "/v1/memories", { ...MEMORY, slug });
  const { key, ...sealed } = await sealShare("memory", MEMORY);
  const created = await ask(sender, "POST", `/v1/memories/${slug}/shares`, { ...sealed, ...options });
  expect(created.status).toBe(201);
  return { id: sealed.id, key, access: await shareAccess(key) };
};

beforeAll(async () => {
  resetDatabase();
  sender = await signUp("Sender");
  person = await signUp("Receiver");
  viewer = await joinTeam(person, "Reader", "viewer");
});

beforeEach(resetRateLimits);

afterEach(() => {
  globalThis.fetch = realFetch;
});

test("an item goes from one server to another, private, without overwriting and without the key", async () => {
  const link = await shareMemory();
  throughRemote();
  const { data } = await bring({ id: link.id, access: link.access });
  const payload = data.sealed && (await openShare(link, "memory", data.sealed));
  expect(payload).toEqual(MEMORY);
  expect(JSON.stringify(sent)).not.toContain(link.key);
  expect(sent.map(({ url }) => url)).toEqual([`${REMOTE}/v1/shares/${link.id}/open`]);
  expect([...new Headers(sent[0]?.init?.headers).keys()].sort()).toEqual(["accept", "content-type", "user-agent"]);
  if (!payload) return;
  const save = async (attempt: number) =>
    ask<MemoryView>(
      person,
      "POST",
      "/v1/memories",
      importedItem("memory", payload, { host: new URL(REMOTE).host, attempt }),
    );
  const saved = await save(1);
  expect(saved.data).toMatchObject({
    slug: "regra-unica",
    visibility: "private",
    pinned: false,
    folderId: null,
    receivedFrom: "93.184.215.14",
  });
  expect((await save(1)).error?.code).toBe("ALREADY_EXISTS");
  expect((await save(2)).data.slug).toBe("regra-unica-2");
});

test("skill and secret are saved private through their normal routes", async () => {
  const skill = importedItem(
    "skill",
    { name: "技能", description: "", body: "x", files: [{ path: "a.md", content: "y" }] },
    { host: "box.example" },
  );
  expect((await ask<SkillView>(person, "POST", "/v1/skills", skill)).data).toMatchObject({
    slug: "skill",
    visibility: "private",
    fileCount: 1,
    receivedFrom: "box.example",
  });
  const secret = importedItem("secret", { name: "Tok en", type: "key", value: "v" }, { host: "box.example" });
  expect((await ask<SecretView>(person, "POST", "/v1/secrets", secret)).data).toMatchObject({
    name: "tok-en",
    vaultId: null,
    apiKeyIds: [],
    receivedFrom: "box.example",
  });
  expect((await ask(viewer, "POST", "/v1/memories", importedItem("memory", MEMORY, { host: "x.y" }))).status).toBe(403);
});

test("a skill from a link is saved turned off, whatever the request says, until someone turns it on", async () => {
  const skill = { name: "Off", description: "", body: "x", files: [] };
  expect(importedItem("skill", skill, { host: "box.example" }).enabled).toBe(false);
  const save = (slug: string, json: object) =>
    ask<SkillView>(person, "POST", "/v1/skills", { ...skill, slug, visibility: "private", ...json });
  const received = { receivedFrom: "box.example" };
  expect((await save("off-by-default", received)).data.enabled).toBe(false);
  expect((await save("off-anyway", { ...received, enabled: true })).data.enabled).toBe(false);
  expect((await save("own-skill", { enabled: true })).data.enabled).toBe(true);
  const turnedOn = await ask<SkillView>(person, "PATCH", "/v1/skills/off-anyway", { enabled: true });
  expect(turnedOn.data).toMatchObject({ enabled: true, receivedFrom: "box.example" });
  const { key: bearer } = await createApiKey(person, "saver");
  const byKey = await call("/v1/skills", { method: "POST", bearer, json: { ...skill, slug: "by-key", ...received } });
  expect((await body<SkillView>(byKey)).data).toMatchObject({ enabled: true, receivedFrom: null });
});

test("a one-time link is only spent after the confirmation, for the right kind, by who may save", async () => {
  const link = await shareMemory({ oneTime: true });
  const { key: _, ...reference } = link;
  throughRemote();
  expect((await bring(reference)).data).toMatchObject({ kind: "memory", oneTime: true, sealed: null });
  expect((await bring({ ...reference, kind: "skill", confirm: true })).data).toMatchObject({
    kind: "memory",
    sealed: null,
  });
  sent = [];
  expect(await outcome({ ...reference, confirm: true }, viewer)).toEqual([403, "FORBIDDEN"]);
  expect(sent).toEqual([]);
  expect((await bring({ ...reference, confirm: true })).data.sealed).not.toBeNull();
  expect(await outcome({ ...reference, confirm: true })).toEqual([404, "SHARE_UNAVAILABLE"]);
});

test("a member who only reads brings and keeps a secret, but not a memory or a skill", async () => {
  const payload = { name: "Received", type: "key" as const, value: "value-from-afar" };
  const { id, key, ciphertext, nonce } = await sealShare("secret", payload);
  answerJson({ kind: "secret", oneTime: false, expiresAt: null, sealed: { ciphertext, nonce } });
  for (const kind of ["memory", "skill"]) expect(await outcome({ id, kind }, viewer)).toEqual([403, "FORBIDDEN"]);
  expect(sent).toEqual([]);
  const { data } = await bring({ id, kind: "secret" }, viewer);
  const opened = data.sealed && (await openShare({ id, key }, "secret", data.sealed));
  expect(opened).toEqual(payload);
  if (!opened) return;
  const saved = await ask<SecretView>(
    viewer,
    "POST",
    "/v1/secrets",
    importedItem("secret", opened, { host: "box.example" }),
  );
  expect(saved.data).toMatchObject({ name: "received", vaultId: null, receivedFrom: "box.example" });
});

test("a link of this same server is answered without any request", async () => {
  const link = await shareMemory();
  answerWith(() => new Response("never"));
  const { data } = await bring({ origin: new URL(env.PUBLIC_URL).origin, id: link.id, access: link.access });
  expect(data.sealed && (await openShare(link, "memory", data.sealed))).toEqual(MEMORY);
  expect(sent).toEqual([]);
});

test("an address that is not a plain https origin is refused before anything is sent", async () => {
  answerJson(ANSWER);
  for (const origin of [
    "http://93.184.215.14",
    "https://user:pass@93.184.215.14",
    "https://93.184.215.14/",
    "https://93.184.215.14/path",
    "https://93.184.215.14?x=1",
    "https://93.184.215.14#x",
    "https://93.184.215.14:22",
    "https://93.184.215.14:443",
    "https://BOX.example",
    "https://2130706433",
    "http://localhost.evil.example",
    "http://127.0.0.2:4312",
    "ftp://box.example",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "box.example",
  ])
    expect([origin, ...(await outcome({ origin }))]).toEqual([origin, 400, "INVALID_INPUT"]);
  for (const json of [{ id: "../../x" }, { access: "x" }, { key: "c".repeat(43) }, { kind: "folder" }])
    expect(await outcome(json)).toEqual([400, "INVALID_INPUT"]);
  expect(sent).toEqual([]);
});

test("private addresses look like any unreachable server and receive nothing", async () => {
  answerJson(ANSWER);
  const lookup = spyOn(dnsResolver, "lookup").mockImplementation((async () => [
    { address: "10.0.0.7", family: 4 },
  ]) as unknown as typeof dnsResolver.lookup);
  try {
    for (const origin of [
      "https://127.0.0.1:8443",
      "http://localhost:9999",
      "http://[::1]:9999",
      "https://10.0.0.5",
      "https://169.254.169.254",
      "https://[::ffff:a00:5]",
      "https://[64:ff9b::a00:5]",
      "https://[fd00::1]",
      "https://rebound.example",
      "https://metadata.internal",
    ])
      expect([origin, ...(await outcome({ origin }))]).toEqual([origin, ...UNREACHABLE]);
    expect(sent).toEqual([]);
  } finally {
    lookup.mockRestore();
  }
});

test("only the exact answer passes: no redirect, no other content, no oversize", async () => {
  const refused = async (answer: () => Response) => {
    answerWith(answer);
    const result = await bring({ confirm: true });
    expect([result.status, result.error?.code]).toEqual(UNREACHABLE);
    expect(JSON.stringify(result)).not.toContain("internal-words");
    return sent.length;
  };
  const redirect = () => new Response(null, { status: 307, headers: { location: "https://8.8.8.8/v1" } });
  expect(await refused(redirect)).toBe(1);
  await refused(() => new Response("<html>internal-words</html>"));
  await refused(() => Response.json({ data: { secret: "internal-words" }, error: null }));
  await refused(() => Response.json({ data: ANSWER, error: null }, { status: 500 }));
  await refused(() => Response.json({ data: ANSWER, error: null }));
  await refused(() => Response.json({ data: { ...ANSWER, sealed: { ...SEALED, ciphertext: "<b>" } }, error: null }));
  await refused(() =>
    Response.json({ data: { ...ANSWER, sealed: { ...SEALED, ciphertext: "A".repeat(820_001) } }, error: null }),
  );
  await refused(() => new Response("x", { headers: { "content-length": "99000000" } }));
  await refused(() => {
    throw new Error("internal-words");
  });
  answerJson({ ...ANSWER, sealed: { ...SEALED, extra: 1 }, extra: "internal-words" });
  expect((await bring({})).data).toEqual({ ...ANSWER, sealed: SEALED });
});

test("the refusals of the other server keep their meaning", async () => {
  answerJson({ data: null, error: { code: "SHARE_UNAVAILABLE" } }, 404);
  expect(await outcome({})).toEqual([404, "SHARE_UNAVAILABLE"]);
  answerJson({ data: null, error: { code: "NOT_FOUND" } }, 404);
  expect(await outcome({})).toEqual(UNREACHABLE);
  answerJson({}, 429);
  expect(await outcome({})).toEqual([429, "RATE_LIMITED"]);
});

test("importing needs a session of this panel and is limited per person", async () => {
  answerJson({ ...ANSWER, sealed: SEALED });
  const json = { origin: REMOTE, id: "a".repeat(22), access: "b".repeat(43), kind: "memory" };
  expect((await call("/v1/shares/import", { method: "POST", json })).status).toBe(401);
  const foreign = await app.request("/v1/shares/import", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: person.cookie, origin: "https://evil.example" },
    body: JSON.stringify(json),
  });
  expect(foreign.status).toBe(403);
  expect(sent).toEqual([]);
  for (let count = 0; count < 20; count += 1) expect((await bring({})).status).toBe(200);
  expect((await bring({})).status).toBe(429);
});

test("an administrator who allows private addresses can import from one", async () => {
  const restore = withEnv("RUNELAY_ALLOW_PRIVATE_URLS", true);
  try {
    answerJson({ ...ANSWER, sealed: SEALED });
    expect((await bring({ origin: "https://10.0.0.5:8443" })).status).toBe(200);
    expect(await outcome({ origin: "http://10.0.0.5:8443" })).toEqual([400, "INVALID_INPUT"]);
  } finally {
    restore();
  }
});
