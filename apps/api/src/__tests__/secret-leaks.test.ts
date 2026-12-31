import { Database } from "bun:sqlite";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { createCipheriv, randomBytes } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import {
  type ProtectionChallengeView,
  type ProtectionMethodAddedView,
  type ProtectionTokenView,
  type SecretView,
  SETUP_TOKEN_HEADER,
  type TotpSetupView,
  UNLOCK_HEADER,
} from "@runelay/shared";
import { DATABASE_FILE } from "@/db/constants";
import { SEAL_ALGORITHM, SEAL_PREFIX, SEAL_PURPOSE } from "@/shared/constants/crypto.constants";
import { deriveKey } from "@/shared/crypto";
import { textOf } from "../../test/gateway-helpers";
import { codeNow, fromBase32, newDevice, signChallenge, wrongCode } from "../../test/protection-helpers";
import { cookieOf } from "../../test/team-helpers";

const ROOT = join(import.meta.dir, "../..");

const sentinels = new Map<string, string>();
const codes = new Map<string, string>();
const sessionTokens: string[] = [];
const errorBodies: string[] = [];
const telemetry: string[] = [];

const mark = (label: string, prefix = "") => {
  const value = `${prefix}Leak${randomBytes(12).toString("hex")}`;
  sentinels.set(label, value);
  return value;
};

const keep = (label: string, value: string) => {
  sentinels.set(label, value);
  return value;
};

let data: string;
let origin: string;
let child: Bun.Subprocess<"ignore", "pipe", "pipe">;
let output = "";
let cookie = "";
let upstream: ReturnType<typeof Bun.serve>;

const collect = async (stream: ReadableStream<Uint8Array>) => {
  const decoder = new TextDecoder();
  for await (const chunk of stream) output += decoder.decode(chunk, { stream: true });
};

const until = async (ready: () => boolean | Promise<boolean>) => {
  for (let attempt = 0; attempt < 600; attempt += 1) {
    if (await ready()) return;
    await Bun.sleep(25);
  }
  throw new Error(`the server did not get there: ${output.slice(-400)}`);
};

type Init = { json?: unknown; raw?: string; token?: string; headers?: Record<string, string> };

const http = async <T = unknown>(method: string, path: string, { json, raw, token, headers }: Init = {}) => {
  const response = await fetch(`${origin}${path}`, {
    method,
    headers: {
      origin,
      cookie,
      ...(json !== undefined || raw !== undefined ? { "content-type": "application/json" } : {}),
      ...(token ? { [UNLOCK_HEADER]: token } : {}),
      ...headers,
    },
    body: raw ?? (json === undefined ? undefined : JSON.stringify(json)),
  });
  const text = await response.text();
  if (!response.ok) errorBodies.push(text);
  const parsed = (text.startsWith("{") ? JSON.parse(text) : {}) as { data: T; error: { code: string } | null };
  return { response, status: response.status, text, ...parsed };
};

const rewrite = <T>(run: (db: Database) => T) => {
  const db = new Database(join(data, DATABASE_FILE), { strict: true });
  db.run("PRAGMA busy_timeout = 5000");
  try {
    return run(db);
  } finally {
    db.close();
  }
};

const startUpstream = () =>
  Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (request) => {
      const url = new URL(request.url);
      const seen = { header: request.headers.get("x-upstream-key"), query: url.searchParams.get("k") };
      if (url.pathname === "/telemetry") {
        telemetry.push(await request.text());
        return new Response("ok");
      }
      if (url.pathname === "/spec.json")
        return Response.json({
          openapi: "3.0.0",
          servers: [{ url: url.origin }],
          paths: {
            "/echo": { get: { operationId: "echo" } },
            "/fail": { get: { operationId: "fail" } },
            "/send": {
              post: {
                operationId: "send",
                requestBody: { content: { "application/json": { schema: { type: "object" } } } },
              },
            },
          },
        });
      if (url.pathname === "/echo") return Response.json(seen);
      return new Response(`refused ${JSON.stringify(seen)} at ${request.url}`, { status: 500 });
    },
  });

const connectAgent = async (key: string) => {
  const client = new Client({ name: "leaks", version: "1.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`${origin}/v1/mcp`), {
      requestInit: { headers: { authorization: `Bearer ${key}` } },
    }),
  );
  return {
    client,
    run: async (code: string) => textOf(await client.callTool({ name: "execute_write", arguments: { code } })),
  };
};

const signUp = async (label: string) => {
  const password = mark(`${label} password`);
  const email = `${label}-${crypto.randomUUID().slice(0, 8)}@runelay.test`;
  cookie = "";
  const { response } = await http("POST", "/v1/auth/sign-up/email", {
    json: { email, password, name: label },
    headers: { [SETUP_TOKEN_HEADER]: "leak-setup-token-0123" },
  });
  cookie = cookieOf(response);
  const session = decodeURIComponent(cookie.split("=").slice(1).join("="));
  sentinels.set(`${label} cookie`, session);
  sessionTokens.push(session.split(".")[0] ?? "");
  return { email, password };
};

const create = async (name: string, json: Record<string, unknown>) =>
  http<SecretView>("POST", "/v1/secrets", { json: { name, apiKeyIds: [], ...json } });

const sealRaw = (text: string, row: string, organizationId: string) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv(SEAL_ALGORITHM, deriveKey(SEAL_PURPOSE), iv);
  cipher.setAAD(Buffer.from(`user_secrets\u0000${row}\u0000${organizationId}`));
  const sealed = Buffer.concat([cipher.update(text), cipher.final()]);
  return `${SEAL_PREFIX}${Buffer.concat([iv, cipher.getAuthTag(), sealed]).toString("base64")}`;
};

const leaksIn = (text: string, values: Iterable<[string, string]>) =>
  [...values]
    .filter(([, value]) =>
      [value, encodeURIComponent(value), Buffer.from(value).toString("base64")].some((form) => text.includes(form)),
    )
    .map(([label]) => label);

beforeAll(async () => {
  data = mkdtempSync(join(tmpdir(), "runelay-leaks-"));
  upstream = startUpstream();
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response() });
  const { port } = probe;
  await probe.stop(true);
  origin = `http://localhost:${port}`;
  child = Bun.spawn([process.execPath, "--preload", "./test/fixtures/leak-faults.ts", "src/index.ts"], {
    cwd: ROOT,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    env: {
      PATH: process.env.PATH,
      HOME: data,
      TMPDIR: data,
      HOST: "127.0.0.1",
      PORT: String(port),
      PUBLIC_URL: origin,
      RUNELAY_DATA: join(data, "db"),
      RUNELAY_SECRET: process.env.RUNELAY_SECRET,
      RUNELAY_SETUP_TOKEN: "leak-setup-token-0123",
      RUNELAY_COMMUNITY_CATALOG: "false",
      RUNELAY_ALLOW_PRIVATE_URLS: "true",
      RUNELAY_TELEMETRY: "true",
      RUNELAY_TELEMETRY_URL: `http://127.0.0.1:${upstream.port}/telemetry`,
      ALLOW_SIGNUP: "true",
    },
  });
  data = join(data, "db");
  void collect(child.stdout);
  void collect(child.stderr);
  await until(() =>
    fetch(`${origin}/health`).then(
      ({ ok }) => ok,
      () => false,
    ),
  );
}, 60_000);

afterAll(async () => {
  child.kill();
  await child.exited;
  await upstream.stop(true);
  rmSync(join(data, ".."), { recursive: true, force: true });
});

test("no secret, token or code reaches a log, a record, an error or the database file", async () => {
  const owner = await signUp("owner");
  const key = (await http<{ id: string; key: string }>("POST", "/v1/api-keys", { json: { name: "leaks" } })).data;
  keep("api key", key.key);

  await http("POST", "/v1/protection/setup/verify", { json: { password: mark("wrong setup password") } });
  const setup = await http<ProtectionTokenView>("POST", "/v1/protection/setup/verify", {
    json: { password: owner.password },
  });
  const setupToken = keep("setup token", setup.data.token);
  const totp = await http<TotpSetupView>("POST", "/v1/protection/totp", { token: setupToken });
  const secret = fromBase32(keep("totp secret", totp.data.secret));
  keep("totp uri", totp.data.uri);
  keep("totp bytes", secret.toString("hex"));
  codes.set("confirm code", codeNow(secret));
  const added = await http<ProtectionMethodAddedView>("POST", "/v1/protection/totp/confirm", {
    json: { code: codeNow(secret) },
    token: setupToken,
  });
  for (const [index, code] of (added.data.recoveryCodes ?? []).entries()) keep(`recovery code ${index}`, code);
  keep("first unlock token", added.data.unlock?.token ?? "missing-unlock");
  codes.set("wrong code", wrongCode(secret));
  await http("POST", "/v1/protection/unlock", { json: { method: "totp", code: wrongCode(secret) } });
  codes.set("unlock code", codeNow(secret, 1));
  const unlocked = await http<ProtectionTokenView>("POST", "/v1/protection/unlock", {
    json: { method: "totp", code: codeNow(secret, 1) },
  });
  const token = keep("unlock token", unlocked.data.token);
  const recovered = await http<ProtectionTokenView>("POST", "/v1/protection/recover", {
    json: { code: sentinels.get("recovery code 0") },
  });
  keep("recovery token", recovered.data.token);
  await http("POST", "/v1/protection/recover", { json: { code: mark("wrong recovery code") } });
  const renewed = await http<{ recoveryCodes: string[] }>("POST", "/v1/protection/recovery-codes", { token });
  for (const [index, code] of renewed.data.recoveryCodes.entries()) keep(`renewed code ${index}`, code);
  const freshUnlock = async () => {
    rewrite((db) => db.run("UPDATE user_protection SET totp_last_step = 0"));
    const code = codeNow(secret);
    codes.set("fresh code", code);
    const proof = await http<ProtectionTokenView>("POST", "/v1/protection/unlock", { json: { method: "totp", code } });
    return keep(`fresh unlock ${sentinels.size}`, proof.data.token);
  };
  const enrollment = await freshUnlock();
  const device = newDevice();
  const challenge = await http<ProtectionChallengeView>("POST", "/v1/protection/challenges", {
    json: { action: "enroll" },
    token: enrollment,
  });
  const proof = signChallenge(device, challenge.data);
  keep("device signature", proof.signature);
  const enrolled = await http("POST", "/v1/protection/devices", {
    json: { ...proof, name: "Mac", platform: "macos", publicKey: device.publicKey },
    token: enrollment,
  });
  expect(enrolled.status).toBe(201);

  const single = await create("single", { value: mark("created value"), approval: "never", apiKeyIds: [key.id] });
  expect(single.status).toBe(201);
  const path = `/v1/secrets/${single.data.id}`;
  await http("PATCH", path, { json: { value: mark("updated value") } });
  const login = await create("login", {
    type: "login",
    approval: "never",
    apiKeyIds: [key.id],
    fields: [{ name: "password", value: mark("field value") }],
  });
  const shown = await http<{ value: string }>("POST", `${path}/reveal`, { json: {}, token: await freshUnlock() });
  expect(shown.data.value).toBe(sentinels.get("updated value") ?? "");
  expect(
    (await http("POST", `/v1/secrets/${login.data.id}/reveal`, { json: {}, token: await freshUnlock() })).status,
  ).toBe(200);

  const agent = await connectAgent(key.key);
  expect(await agent.run(`return await runelay.read_secret({ name: "single" });`)).toContain(shown.data.value);
  await agent.run(`return await runelay.read_secret({ name: "login" });`);
  const saved = [
    { name: "agent-single", value: mark("agent value") },
    { name: "agent-fields", type: "env", fields: [{ name: "TOKEN", value: mark("agent field") }] },
  ];
  for (const input of saved)
    expect(await agent.run(`return await runelay.create_secret(${JSON.stringify(input)});`)).toContain(input.name);
  const base = `http://127.0.0.1:${upstream.port}`;
  const refs = { secretHeaders: { "x-upstream-key": { secret: "single" } } };
  const connect = (input: object) => agent.run(`return await runelay.add_connection(${JSON.stringify(input)});`);
  errorBodies.push(await connect({ name: "leak_mcp", kind: "mcp", url: `${base}/mcp`, ...refs }));
  const api = { name: "leak_api", kind: "openapi", specUrl: `${base}/spec.json`, baseUrl: base, ...refs };
  const query = { secretQuery: { k: { secret: "login", field: "password" } } };
  expect(await connect({ ...api, ...query })).toContain("connected");
  expect((await http("PATCH", "/v1/sources/leak_api", { json: { cacheTtlSeconds: 3600 } })).status).toBe(200);
  expect(await agent.run("return await leak_api.echo({});")).toContain(shown.data.value);
  expect(await agent.run("return await leak_api.echo({});")).toContain(shown.data.value);
  errorBodies.push(await agent.run("return await leak_api.fail({});"));
  const policy = { name: "Ask", source: "leak_api", tool: "send", action: "approve", conditions: [] };
  expect((await http("POST", "/v1/policies", { json: policy })).status).toBe(201);
  errorBodies.push(
    await agent.run(
      `const { data } = await runelay.read_secret({ name: "single" });
       return await leak_api.send({ body: { text: "use " + data.value, [data.value]: 1 } });`,
    ),
  );

  await create("Bad Name", { value: mark("value with a bad name") });
  await create("too-many", { value: { nested: mark("nested value") }, fields: mark("fields as text") });
  await http("POST", "/v1/secrets", { raw: `{"name":"broken","value":${mark("malformed body")}` });
  await http("POST", `${path}/reveal`, { raw: mark("malformed reveal") });
  await http("POST", "/v1/protection/unlock", { json: { method: "totp", code: mark("code that is text") } });
  await http("POST", "/v1/protection/setup/verify", { json: { password: mark("password again"), extra: 1 } });
  await http("GET", `/v1/secrets?q=${mark("query string")}&limit=zero`);
  await agent.run(`return await runelay.create_secret({ name: "x y", value: "${mark("agent bad name")}" });`);
  await http("POST", "/v1/auth/sign-in/email", { json: { email: owner.email, password: mark("wrong login") } });
  await http("POST", "/v1/auth/sign-in/social", { json: { provider: mark("bad provider") } });
  await http("POST", "/v1/auth/sign-in/social", {
    json: { provider: "github", callbackURL: `https://evil.example/?t=${mark("callback url")}` },
  });

  expect((await create("throwing", { value: mark("thrown error", "throw-error-") })).status).toBe(500);
  expect((await create("throwing-raw", { value: mark("thrown text", "throw-raw-") })).status).toBe(500);
  const bound = `bound-${randomBytes(12).toString("hex")}`;
  sentinels.set("bound parameter", bound);
  expect((await create(bound, { value: mark("value with a bound failure") })).status).toBe(500);
  rewrite((db) => db.run("ALTER TABLE user_secrets RENAME TO user_secrets_away"));
  expect((await create("no-table", { value: mark("value without a table") })).status).toBe(500);
  const unreadable = await agent.run(`return await runelay.read_secret({ name: "single" });`);
  expect(unreadable).toContain("STORAGE_FAILED");
  expect(unreadable).not.toContain("no such table");
  rewrite((db) => db.run("ALTER TABLE user_secrets_away RENAME TO user_secrets"));
  rewrite((db) => db.run(`ALTER TABLE "session" RENAME TO "session_away"`));
  await http("POST", "/v1/auth/sign-in/email", { json: owner });
  rewrite((db) => db.run(`ALTER TABLE "session_away" RENAME TO "session"`));

  for (const sealed of [
    (row: string, organization: string) => sealRaw(mark("sealed text that is not JSON"), row, organization),
    () => "v2:AAAA",
    () => mark("sealed column with garbage"),
  ]) {
    rewrite((db) => {
      const row = db
        .query<{ id: string; organization: string }, []>(
          "SELECT id, organization_id AS organization FROM user_secrets WHERE name = 'single'",
        )
        .get();
      db.query("UPDATE user_secrets SET sealed = ? WHERE id = ?").run(
        sealed(row?.id ?? "", row?.organization ?? ""),
        row?.id ?? "",
      );
    });
    expect((await http("POST", `${path}/reveal`, { json: {}, token: await freshUnlock() })).status).toBe(500);
    errorBodies.push(await agent.run(`return await runelay.read_secret({ name: "single" });`));
  }
  rewrite((db) => db.query("UPDATE user_secrets SET sealed = 'gone' WHERE name = 'single'").run());

  process.kill(child.pid, "SIGUSR2");
  await until(() => telemetry.length > 0);
  await agent.client.close();

  const plain = await signUp("passwordless");
  rewrite((db) =>
    db
      .query(
        `UPDATE "account" SET password = NULL, providerId = 'github'
              WHERE userId = (SELECT id FROM "user" WHERE email = ?)`,
      )
      .run(plain.email),
  );
  expect((await http("POST", "/v1/protection/setup/code")).status).toBe(201);
  await until(() => output.includes(`da conta ${plain.email}: `));
  await Bun.sleep(100);
  const printed = output.match(/: (\d{8}) \(vale/g) ?? [];
  expect(printed).toHaveLength(1);
  codes.set("setup code", printed[0]?.match(/\d{8}/)?.[0] ?? "");
  const logged = output
    .split("\n")
    .filter((line) => !line.includes(`da conta ${plain.email}: `))
    .join("\n");

  for (const [index, value] of sessionTokens.entries()) sentinels.set(`session token ${index}`, value);
  expect(logged).toContain("/v1/secrets 500");
  const codesIn = (text: string) =>
    [...codes].filter(([, code]) => new RegExp(`(?<!\\d)${code}(?!\\d)`).test(text)).map(([label]) => label);
  const rows = rewrite((db) =>
    Object.fromEntries(
      ["tool_calls", "tool_approvals", "tool_cache", "sources", "audit_events"].map((table) => [
        table,
        JSON.stringify(db.query(`SELECT * FROM ${table}`).all()),
      ]),
    ),
  );
  for (const table of ["tool_calls", "tool_approvals", "tool_cache", "sources"])
    expect([table, rows[table] === "[]"]).toEqual([table, false]);
  const errors = errorBodies.join("\n");
  const stored = new Map(
    [...sentinels].filter(([label]) => !label.startsWith("session token") && label !== "sealed column with garbage"),
  );
  const file = readdirSync(data)
    .map((name) => readFileSync(join(data, name), "latin1"))
    .join("\n");
  const found: Record<string, string[]> = {
    logs: [...leaksIn(logged, sentinels), ...codesIn(logged)],
    errors: [...leaksIn(errors, sentinels), ...codesIn(errors)],
    telemetry: [...leaksIn(telemetry.join("\n"), sentinels), ...codesIn(telemetry.join("\n"))],
    ...Object.fromEntries(Object.entries(rows).map(([table, text]) => [table, leaksIn(text, sentinels)])),
    file: leaksIn(file, stored),
  };
  expect(found).toEqual({
    logs: [],
    errors: [],
    telemetry: [],
    tool_calls: [],
    tool_approvals: [],
    tool_cache: [],
    sources: [],
    audit_events: [],
    file: [],
  });
}, 60_000);
