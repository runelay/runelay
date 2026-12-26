import { beforeAll, expect, spyOn, test } from "bun:test";
import type { SecretView } from "@runelay/shared";
import { UNLOCK_HEADER } from "@runelay/shared";
import { app } from "@/app";
import { db } from "@/db/connection";
import { call, resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import { ask, type Guarded, protect, secondSession, unlocked } from "../../../../test/protection-helpers";
import { joinTeam } from "../../../../test/team-helpers";

const VALUE = "reveal-me-4f1c";

let owner: Guarded;
let editor: Guarded;
let reader: Guarded;
let vaultId: string;
let sequence = 0;

const item = async (json: Record<string, unknown> = {}, account: TestAccount = owner) => {
  sequence += 1;
  const input = { name: `reveal-${sequence}`, apiKeyIds: [], ...(json.fields ? {} : { value: VALUE }), ...json };
  return (await ask<SecretView>(account, "POST", "/v1/secrets", input)).data;
};

const reveal = (account: TestAccount, id: string, token?: string, json: object = {}) =>
  ask(account, "POST", `/v1/secrets/${id}/reveal`, json, token);

beforeAll(async () => {
  resetDatabase();
  const account = await signUp("Reveal owner");
  const editing = await joinTeam(account, "Editor", "member");
  const reading = await joinTeam(account, "Reader", "viewer");
  const access = [
    { roleId: "member", level: "edit" },
    { roleId: "viewer", level: "use" },
  ];
  const created = await ask<{ id: string }>(account, "POST", "/v1/secrets/vaults", {
    name: "Reveal",
    color: "blue",
    access,
  });
  vaultId = created.data.id;
  [owner, editor, reader] = [await protect(account), await protect(editing), await protect(reading)];
});

test("shows one value, every field or one field, and is never cached", async () => {
  const token = await unlocked(owner);
  const single = await reveal(owner, (await item()).id, token);
  expect(single.data).toEqual({ value: VALUE });
  expect(single.headers.get("cache-control")).toBe("no-store");
  const fields = [
    { name: "user", value: "ana" },
    { name: "password", value: VALUE },
  ];
  const login = await item({ type: "login", fields });
  expect((await reveal(owner, login.id, token)).error?.code).toBe("UNLOCK_REQUIRED");
  expect((await reveal(owner, login.id, await unlocked(owner))).data).toEqual({ fields });
  expect((await reveal(owner, login.id, await unlocked(owner), { field: "password" })).data).toEqual({ value: VALUE });
  const unknown = await reveal(owner, login.id, await unlocked(owner), { field: "nope" });
  expect([unknown.status, unknown.error?.code]).toEqual([400, "INVALID_INPUT"]);
});

test("a cookie alone, a foreign token or no protection never shows a value", async () => {
  const secret = await item();
  const token = await unlocked(owner);
  for (const refused of [await reveal(owner, secret.id), await reveal(await secondSession(owner), secret.id, token)]) {
    expect([refused.status, refused.error?.code]).toEqual([403, "UNLOCK_REQUIRED"]);
    expect(refused.headers.get("cache-control")).toBe("no-store");
  }
  const plain = await signUp("Plain");
  const own = await item({}, plain);
  const never = await reveal(plain, own.id);
  expect([never.status, never.error?.code]).toEqual([403, "PROTECTION_REQUIRED"]);
});

test("a shared vault shows values to who edits and not to who only uses", async () => {
  const shared = await item({ vaultId });
  expect((await reveal(editor, shared.id, await unlocked(editor))).data).toEqual({ value: VALUE });
  const refused = await reveal(reader, shared.id, await unlocked(reader));
  expect([refused.status, refused.error?.code]).toEqual([403, "FORBIDDEN"]);
  const personal = await item();
  expect((await reveal(editor, personal.id, await unlocked(editor))).status).toBe(404);
});

test("refuses API keys, another origin and a missing origin", async () => {
  const secret = await item();
  const { key } = (await ask<{ key: string }>(owner, "POST", "/v1/api-keys", { name: "bearer" }, await unlocked(owner)))
    .data;
  const path = `/v1/secrets/${secret.id}/reveal`;
  expect((await call(path, { method: "POST", bearer: key, json: {} })).status).toBe(403);
  const token = await unlocked(owner);
  const headers = { cookie: owner.cookie, "content-type": "application/json", [UNLOCK_HEADER]: token };
  for (const origin of [undefined, "https://evil.example", "null"]) {
    const response = await app.request(path, {
      method: "POST",
      headers: { ...headers, ...(origin ? { origin } : {}) },
      body: "{}",
    });
    expect(response.status).toBe(403);
    expect(await response.text()).not.toContain(VALUE);
  }
});

test("is recorded for the caller alone, without the value", async () => {
  const log = spyOn(console, "log").mockImplementation(() => {});
  try {
    const shared = await item({ vaultId });
    await reveal(editor, shared.id, await unlocked(editor));
    const tool = `reveal_secret:${shared.name}`;
    const calls = async (account: TestAccount) =>
      JSON.stringify((await ask(account, "GET", "/v1/activity/calls")).data);
    expect(await calls(editor)).toContain(tool);
    expect(await calls(owner)).not.toContain(tool);
    expect(JSON.stringify(db.query("SELECT * FROM tool_calls").all())).not.toContain(VALUE);
    expect(log.mock.calls.flat().join("\n")).not.toContain(VALUE);
  } finally {
    log.mockRestore();
  }
});

test("is rate limited per user", async () => {
  const account = await protect(await signUp("Fast"));
  const secret = await item({}, account);
  const statuses = new Set<number>();
  for (let attempt = 0; attempt < 61; attempt += 1)
    statuses.add((await reveal(account, secret.id, await unlocked(account))).status);
  expect([...statuses]).toEqual([200, 429]);
});
