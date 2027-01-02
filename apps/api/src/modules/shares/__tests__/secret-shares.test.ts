import { beforeAll, beforeEach, expect, jest, spyOn, test } from "bun:test";
import type { ActivityCallView, OpenedShareView, Page, ShareSettingsView, ShareView } from "@runelay/shared";
import { openShare, type SealedShare, sealShare, shareAccess } from "@runelay/shared/share-crypto";
import { app } from "@/app";
import { db } from "@/db/connection";
import { resetRateLimits } from "@/modules/auth/services/rate-limit.service";
import { RUNELAY_METHODS } from "@/modules/gateway/constants/codemode.constants";
import { startShareSweep, sweepDueShares, sweepShares } from "@/modules/shares/services/share.service";
import { body, call, createApiKey, resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import { ask, type Guarded, protect, secondSession, unlocked } from "../../../../test/protection-helpers";
import { joinTeam, memberIdOf } from "../../../../test/team-helpers";
import { createItem, createVault } from "../../../../test/vault-helpers";

const VALUE = "share-me-91b7";
const NEUTRAL =
  '{"data":null,"error":{"code":"SHARE_UNAVAILABLE","status":404,"message":"Este link não está mais disponível."}}';

let owner: Guarded;
let editor: Guarded;
let reader: Guarded;
let leaving: Guarded;
let bearer: string;
let vaultId: string;
let sequence = 0;

const newItem = async (account: TestAccount, json: Record<string, unknown> = {}) => {
  sequence += 1;
  const created = await createItem(account, { name: `shared-item-${sequence}`, value: VALUE, vaultId, ...json });
  if (created.error) throw new Error(created.error.code);
  return created.data;
};

const seal = () => sealShare("secret", { name: "shared-item", type: "key", value: VALUE });

const send = (
  account: TestAccount,
  secretId: string,
  { key: _, ...sealed }: SealedShare,
  token?: string,
  options: object = {},
) => ask<ShareView>(account, "POST", `/v1/secrets/${secretId}/shares`, { ...sealed, ...options }, token);

const share = async (account: Guarded, secretId: string, options: object = {}) => {
  const sealed = await seal();
  const created = await send(account, secretId, sealed, await unlocked(account), options);
  if (created.error) throw new Error(created.error.code);
  return { ...sealed, view: created.data };
};

const post = (id: string, json: unknown) =>
  app.request(`/v1/shares/${id}/open`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof json === "string" ? json : JSON.stringify(json),
  });

const open = async ({ id, key }: { id: string; key: string }, extra: object = {}) =>
  post(id, { access: await shareAccess(key), ...extra });

const opens = async (link: { id: string; key: string }) => (await open(link, { confirm: true })).status === 200;

const linksOf = async (account: TestAccount, secretId: string) =>
  (await ask<ShareView[]>(account, "GET", `/v1/secrets/${secretId}/shares`)).data;

const stored = (id: string) =>
  db.query<{ ciphertext: string | null }, [string]>("SELECT ciphertext FROM item_shares WHERE id = ?").get(id);

const setLinks = (account: TestAccount, shareLinks: boolean, token?: string) =>
  ask<ShareSettingsView>(account, "PATCH", "/v1/settings/sharing", { shareLinks }, token);

const callsOf = async (account: TestAccount) =>
  (await ask<Page<ActivityCallView>>(account, "GET", "/v1/activity/calls?limit=100")).data.items.map(
    ({ tool }) => tool,
  );

beforeAll(async () => {
  resetDatabase();
  const account = await signUp("Share owner");
  const editing = await joinTeam(account, "Editor", "member");
  const reading = await joinTeam(account, "Reader", "viewer");
  leaving = await protect(await joinTeam(account, "Leaving", "member"));
  bearer = (await createApiKey(account, "agent")).key;
  const vault = await createVault(account, "Shares", [
    { roleId: "member", level: "edit" },
    { roleId: "viewer", level: "use" },
  ]);
  vaultId = vault.data.id;
  [owner, editor, reader] = [await protect(account), await protect(editing), await protect(reading)];
});

beforeEach(resetRateLimits);

test("a link opens the copy and says when it was opened", async () => {
  const item = await newItem(owner);
  const link = await share(owner, item.id);
  expect(link.view).toMatchObject({ id: link.id, status: "active", oneTime: false, outdated: false, openedAt: null });
  expect(Date.parse(link.view.expiresAt ?? "") - Date.parse(link.view.createdAt)).toBe(7 * 86_400_000);
  const response = await open(link);
  expect(response.headers.get("cache-control")).toBe("no-store");
  const { data } = await body<OpenedShareView>(response);
  expect(data.sealed && (await openShare(link, "secret", data.sealed))).toEqual({
    name: "shared-item",
    type: "key",
    value: VALUE,
  });
  expect((await linksOf(owner, item.id))[0]?.openedAt).toBeString();
  expect(await opens(link)).toBe(true);
});

test("the database never holds the value, the key or the access", async () => {
  const item = await newItem(owner);
  const link = await share(owner, item.id);
  await open(link);
  const tables = db.query<{ name: string }, []>("SELECT name FROM sqlite_master WHERE type = 'table'").all();
  const dump = tables.map(({ name }) => JSON.stringify(db.query(`SELECT * FROM "${name}"`).all())).join("");
  expect(dump).toContain(link.id);
  for (const secret of [VALUE, link.key, await shareAccess(link.key)]) expect(dump).not.toContain(secret);
});

test("every refusal is the same answer and burns nothing", async () => {
  const item = await newItem(owner);
  const link = await share(owner, item.id, { oneTime: true });
  const other = await seal();
  const cancelled = await share(owner, item.id);
  await ask(owner, "DELETE", `/v1/secrets/${item.id}/shares/${cancelled.id}`);
  const expired = await share(owner, item.id, { validity: "1h" });
  db.query("UPDATE item_shares SET expires_at = '2020-01-01T00:00:00.000Z' WHERE id = ?").run(expired.id);
  const used = await share(owner, item.id, { oneTime: true });
  expect(await opens(used)).toBe(true);
  const refused = [
    await open({ id: link.id, key: other.key }, { confirm: true }),
    await open(other, { confirm: true }),
    await open(cancelled),
    await open(expired),
    await open(used, { confirm: true }),
    await post(link.id, {}),
    await post(link.id, "not json"),
    await post("short", { access: "x" }),
  ];
  for (const response of refused) expect([response.status, await response.text()]).toEqual([404, NEUTRAL]);
  expect(await opens(link)).toBe(true);
});

test("a one-time link waits for the button, opens once and loses its content", async () => {
  const item = await newItem(owner);
  const link = await share(owner, item.id, { oneTime: true });
  for (let peek = 0; peek < 2; peek += 1) {
    const { data } = await body<OpenedShareView>(await open(link));
    expect(data).toEqual({ kind: "secret", oneTime: true, expiresAt: link.view.expiresAt, sealed: null });
  }
  expect((await linksOf(owner, item.id))[0]?.openedAt).toBeNull();
  const race = await Promise.all(Array.from({ length: 5 }, () => open(link, { confirm: true })));
  expect(race.filter(({ status }) => status === 200)).toHaveLength(1);
  expect(stored(link.id)).toEqual({ ciphertext: null });
  expect((await linksOf(owner, item.id))[0]).toMatchObject({ id: link.id, status: "used" });
});

test("content is erased when the link expires or is cancelled", async () => {
  const item = await newItem(owner);
  const [expired, cancelled] = [await share(owner, item.id), await share(owner, item.id, { validity: "30d" })];
  db.query("UPDATE item_shares SET expires_at = '2020-01-01T00:00:00.000Z' WHERE id = ?").run(expired.id);
  expect(await linksOf(owner, item.id)).toHaveLength(1);
  sweepShares();
  expect(stored(expired.id)).toBeNull();
  const cancel = () => ask(owner, "DELETE", `/v1/secrets/${item.id}/shares/${cancelled.id}`);
  expect((await cancel()).status).toBe(200);
  expect(stored(cancelled.id)).toBeNull();
  expect((await cancel()).error?.code).toBe("SHARE_UNAVAILABLE");
});

test("an empty server skips minute checks but expires a new one-hour link on time", async () => {
  const item = await newItem(owner);
  jest.useFakeTimers();
  const queries = spyOn(db, "query");
  db.run("SAVEPOINT empty_shares");
  try {
    db.run("DELETE FROM item_shares");
    startShareSweep();
    queries.mockClear();
    jest.advanceTimersByTime(60_000);
    expect(queries).not.toHaveBeenCalled();
    const link = await share(owner, item.id, { validity: "1h" });
    jest.advanceTimersByTime(3_599_999);
    expect(stored(link.id)).not.toBeNull();
    jest.advanceTimersByTime(1);
    expect(stored(link.id)).toBeNull();
  } finally {
    queries.mockRestore();
    jest.clearAllTimers();
    jest.useRealTimers();
    db.run("ROLLBACK TO empty_shares");
    db.run("RELEASE empty_shares");
  }
});

test("the sweep erases what expired when the server starts and every minute after", async () => {
  const item = await newItem(owner);
  const [first, second, active] = [
    await share(owner, item.id),
    await share(owner, item.id),
    await share(owner, item.id),
  ];
  const expire = (id: string) =>
    db.query("UPDATE item_shares SET expires_at = '2020-01-01T00:00:00.000Z' WHERE id = ?").run(id);
  jest.useFakeTimers();
  try {
    expire(first.id);
    startShareSweep();
    expect(stored(first.id)).toBeNull();
    expire(second.id);
    expect(stored(second.id)).not.toBeNull();
    jest.advanceTimersByTime(60_000);
    expect(stored(second.id)).toBeNull();
  } finally {
    jest.clearAllTimers();
    jest.useRealTimers();
  }
  expect(await opens(active)).toBe(true);
});

test("a pending share expires at its deadline without waiting for the minute check", async () => {
  const item = await newItem(owner);
  const link = await share(owner, item.id);
  jest.useFakeTimers();
  try {
    const expiry = new Date(Date.now() + 1_500).toISOString();
    db.query("UPDATE item_shares SET expires_at = ? WHERE id = ?").run(expiry, link.id);
    startShareSweep();
    jest.advanceTimersByTime(1_499);
    expect(stored(link.id)).not.toBeNull();
    jest.advanceTimersByTime(1);
    expect(stored(link.id)).toBeNull();
  } finally {
    jest.clearAllTimers();
    jest.useRealTimers();
  }
});

test("the hourly safety sweep rechecks links whose creator no longer has access", async () => {
  const item = await newItem(owner);
  const link = await share(owner, item.id);
  jest.useFakeTimers();
  try {
    startShareSweep();
    db.query("UPDATE item_shares SET creator_id = 'removed' WHERE id = ?").run(link.id);
    jest.advanceTimersByTime(60_000);
    expect(stored(link.id)).not.toBeNull();
    jest.advanceTimersByTime(59 * 60_000);
    expect(stored(link.id)).toBeNull();
  } finally {
    jest.clearAllTimers();
    jest.useRealTimers();
  }
});

test("the expiry sweep retains spent links for 30 days and expires reusable links even after opening", async () => {
  const item = await newItem(owner);
  const used = await share(owner, item.id, { oneTime: true });
  const reusable = await share(owner, item.id);
  expect(await opens(used)).toBe(true);
  expect(await opens(reusable)).toBe(true);
  const day = 86_400_000;
  const past = (days: number) => new Date(Date.now() - days * day).toISOString();
  const age = db.query("UPDATE item_shares SET opened_at = ?, expires_at = ? WHERE id = ?");
  const recent = past(29);
  age.run(recent, past(28), used.id);
  age.run(recent, past(28), reusable.id);
  expect(sweepDueShares()).toBe(Date.parse(recent) + 30 * day);
  expect(stored(used.id)).toEqual({ ciphertext: null });
  expect(stored(reusable.id)).toBeNull();
  age.run(past(30), past(28), used.id);
  sweepDueShares();
  expect(stored(used.id)).toBeNull();
});

test("only who sees the value creates, unlocked and from the panel", async () => {
  const item = await newItem(owner);
  const refused = async (...args: Parameters<typeof send>) => {
    const { status, error } = await send(...args);
    return [status, error?.code];
  };
  expect(await refused(reader, item.id, await seal(), await unlocked(reader))).toEqual([403, "FORBIDDEN"]);
  expect(await refused(owner, item.id, await seal())).toEqual([403, "UNLOCK_REQUIRED"]);
  expect(await refused(await secondSession(owner), item.id, await seal(), await unlocked(owner))).toEqual([
    403,
    "UNLOCK_REQUIRED",
  ]);
  const personal = await newItem(owner, { vaultId: null });
  expect(await refused(editor, personal.id, await seal(), await unlocked(editor))).toEqual([404, "SECRET_NOT_FOUND"]);
  const plain = await signUp("Unprotected");
  const own = await newItem(plain, { vaultId: null });
  expect(await refused(plain, own.id, await seal())).toEqual([403, "PROTECTION_REQUIRED"]);
  expect(await refused(plain, item.id, await seal())).toEqual([404, "SECRET_NOT_FOUND"]);
  const { key: _, ...sealed } = await seal();
  const foreign = await app.request(`/v1/secrets/${item.id}/shares`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: owner.cookie, origin: "https://evil.example" },
    body: JSON.stringify(sealed),
  });
  expect(foreign.status).toBe(403);
  expect(await linksOf(owner, item.id)).toEqual([]);
});

test("keys reach share links only through the agent methods", async () => {
  const item = await newItem(owner);
  const link = await share(owner, item.id);
  const { key: _, ...sealed } = await seal();
  const path = `/v1/secrets/${item.id}/shares`;
  for (const response of [
    await call(path, { bearer }),
    await call(path, { method: "POST", bearer, json: sealed }),
    await call(`${path}/${link.id}`, { method: "DELETE", bearer }),
    await call("/v1/settings/sharing", { bearer }),
    await call("/v1/settings/sharing", { method: "PATCH", bearer, json: { shareLinks: false } }),
  ])
    expect([response.status, (await body(response)).error?.code]).toEqual([403, "FORBIDDEN"]);
  expect((await call(path)).status).toBe(401);
  expect(Object.keys(RUNELAY_METHODS).filter((name) => /share|link/.test(name))).toEqual([
    "share_memory",
    "share_skill",
    "share_secret",
  ]);
  expect(await opens(link)).toBe(true);
});

test("the creator sees their links and who manages the vault sees and cancels all of them", async () => {
  const item = await newItem(owner);
  const mine = await share(owner, item.id);
  const theirs = await share(editor, item.id);
  expect((await linksOf(editor, item.id)).map(({ id }) => id)).toEqual([theirs.id]);
  expect((await ask(editor, "DELETE", `/v1/secrets/${item.id}/shares/${mine.id}`)).status).toBe(404);
  expect(await linksOf(reader, item.id)).toEqual([]);
  const all = await linksOf(owner, item.id);
  expect(all.map(({ creatorName }) => creatorName).sort()).toEqual(["Editor", "Share owner"]);
  expect(JSON.stringify(all)).not.toContain(theirs.ciphertext);
  expect(JSON.stringify(all)).not.toContain(theirs.accessHash);
  expect((await ask(owner, "DELETE", `/v1/secrets/${item.id}/shares/${theirs.id}`)).status).toBe(200);
  expect(await opens(theirs)).toBe(false);
  expect(await opens(mine)).toBe(true);
});

test("only a different value or field marks the link of a secret", async () => {
  const fields = [
    { name: "username", value: "ana" },
    { name: "password", value: VALUE },
  ];
  const cases = [
    { json: {}, same: { value: VALUE }, different: { value: "other" } },
    {
      json: { type: "login", value: undefined, fields },
      same: { fields: [{ name: "password" }, { name: "username", value: "ana" }] },
      different: { fields: [{ name: "username" }, { name: "password", value: "other" }] },
    },
    {
      json: { type: "login", value: undefined, fields },
      same: { fields: [{ name: "username" }, { name: "password" }] },
      different: { fields: [{ name: "password" }] },
    },
  ];
  for (const { json, same, different } of cases) {
    const item = await newItem(owner, json);
    await share(owner, item.id);
    for (const [edit, outdated] of [
      [same, false],
      [{ approval: "always" }, false],
      [different, true],
    ] as const) {
      expect((await ask(owner, "PATCH", `/v1/secrets/${item.id}`, edit)).error).toBeNull();
      expect([edit, (await linksOf(owner, item.id))[0]?.outdated]).toEqual([edit, outdated]);
    }
  }
});

test("a stored value that cannot be read is replaced and marks the link", async () => {
  const item = await newItem(owner);
  await share(owner, item.id);
  db.query("UPDATE user_secrets SET sealed = 'broken' WHERE id = ?").run(item.id);
  expect((await ask(owner, "PATCH", `/v1/secrets/${item.id}`, { value: VALUE })).error).toBeNull();
  expect((await linksOf(owner, item.id))[0]?.outdated).toBe(true);
});

test("a new value keeps the old copy and marks the link", async () => {
  const item = await newItem(owner);
  const link = await share(owner, item.id);
  await ask(owner, "PATCH", `/v1/secrets/${item.id}`, { name: `${item.name}-renamed` });
  expect((await linksOf(owner, item.id))[0]?.outdated).toBe(false);
  await ask(owner, "PATCH", `/v1/secrets/${item.id}`, { value: "brand-new" });
  const fresh = await share(owner, item.id);
  const outdated = Object.fromEntries((await linksOf(owner, item.id)).map((view) => [view.id, view.outdated]));
  expect(outdated).toEqual({ [link.id]: true, [fresh.id]: false });
  expect(await opens(link)).toBe(true);
});

test("a link dies with the item and with a move its creator cannot follow", async () => {
  const deleted = await newItem(owner);
  const first = await share(owner, deleted.id);
  await ask(owner, "DELETE", `/v1/secrets/${deleted.id}`);
  expect([await opens(first), stored(first.id)]).toEqual([false, null]);
  const moved = await newItem(owner);
  const [theirs, mine] = [await share(editor, moved.id), await share(owner, moved.id)];
  await ask(owner, "PATCH", `/v1/secrets/${moved.id}`, { vaultId: null }, await unlocked(owner));
  expect([await opens(theirs), stored(theirs.id)]).toEqual([false, null]);
  expect(await opens(mine)).toBe(true);
});

test("a link dies when its creator loses the value: vault rule, role or leaving", async () => {
  const memberId = await memberIdOf(owner, leaving);
  const vault = await createVaultAs("Temporary", "edit");
  const item = await newItem(owner, { vaultId: vault });
  const byRule = await share(leaving, item.id);
  await setAccess(vault, "use");
  expect([await opens(byRule), stored(byRule.id)]).toEqual([false, null]);
  await setAccess(vault, "edit");
  expect(await opens(byRule)).toBe(false);
  const byRole = await share(leaving, item.id);
  expect((await assignRole(memberId, "viewer")).status).toBe(200);
  expect([await opens(byRole), stored(byRole.id)]).toEqual([false, null]);
  expect((await assignRole(memberId, "member")).status).toBe(200);
  const shared = await share(leaving, item.id);
  const personal = await share(leaving, (await newItem(leaving, { vaultId: null })).id);
  expect((await call(`/v1/organizations/members/${memberId}`, { method: "DELETE", cookie: owner.cookie })).status).toBe(
    200,
  );
  for (const link of [shared, personal]) expect([await opens(link), stored(link.id)]).toEqual([false, null]);
});

test("opening checks access again, also when no event ran", async () => {
  const item = await newItem(owner);
  const link = await share(editor, item.id);
  const seat = "UPDATE member SET role = ? WHERE userId = ? AND organizationId = ?";
  db.query(seat).run("viewer", editor.userId, owner.organizationId);
  expect(await opens(link)).toBe(false);
  db.query(seat).run("member", editor.userId, owner.organizationId);
  expect(await opens(link)).toBe(true);
});

test("turning links off needs the permission and the unlock, and cancels everything", async () => {
  const item = await newItem(owner);
  const link = await share(editor, item.id);
  expect((await ask<ShareSettingsView>(editor, "GET", "/v1/settings/sharing")).data).toEqual({
    shareLinks: true,
    canManage: false,
  });
  expect((await setLinks(editor, false, await unlocked(editor))).error?.code).toBe("FORBIDDEN");
  expect((await setLinks(owner, false)).error?.code).toBe("UNLOCK_REQUIRED");
  expect(await opens(link)).toBe(true);
  expect((await setLinks(owner, false, await unlocked(owner))).data).toEqual({ shareLinks: false, canManage: true });
  expect([await opens(link), stored(link.id)]).toEqual([false, null]);
  expect((await send(owner, item.id, await seal(), await unlocked(owner))).error?.code).toBe("SHARE_LINKS_DISABLED");
  expect((await setLinks(owner, true, await unlocked(owner))).data.shareLinks).toBe(true);
  expect(await opens(link)).toBe(false);
  await share(owner, item.id);
});

test("a repeated id, a malformed body and the 21st link are refused", async () => {
  const item = await newItem(owner);
  const link = await share(owner, item.id);
  const again = await send(owner, item.id, { ...(await seal()), id: link.id }, await unlocked(owner));
  expect(again.error?.code).toBe("ALREADY_EXISTS");
  expect(stored(link.id)?.ciphertext).toBe(link.ciphertext);
  const sealed = await seal();
  for (const wrong of [
    { id: "x" },
    { nonce: "short" },
    { accessHash: "nope" },
    { validity: "1y" },
    { validity: "none" },
    { ciphertext: "A".repeat(420_001) },
    { key: sealed.key },
  ])
    expect((await send(owner, item.id, sealed, await unlocked(owner), wrong)).status).toBe(400);
  const insert = db.query(
    `INSERT INTO item_shares SELECT organization_id, ?, kind, item_id, creator_id, access_hash, nonce, one_time, outdated,
       content_hash, size, created_at, expires_at, opened_at, ciphertext FROM item_shares WHERE id = ?`,
  );
  for (let copy = 1; copy < 20; copy += 1) insert.run(`copy-${item.id}-${copy}`, link.id);
  expect((await send(owner, item.id, sealed, await unlocked(owner))).error?.code).toBe("SHARE_LIMIT_REACHED");
  await ask(owner, "DELETE", `/v1/secrets/${item.id}/shares/${link.id}`);
  expect((await send(owner, item.id, sealed, await unlocked(owner))).status).toBe(201);
});

test("creating is limited per person and opening per address and link", async () => {
  const item = await newItem(owner);
  const sealed = await seal();
  for (let count = 0; count < 20; count += 1) await send(owner, item.id, sealed, await unlocked(owner));
  expect((await send(owner, item.id, sealed, await unlocked(owner))).status).toBe(429);
  expect((await send(editor, item.id, await seal(), await unlocked(editor))).status).toBe(201);
  const wrong = { access: "A".repeat(43) };
  const statuses = async (ids: string[]) => {
    const seen: number[] = [];
    for (const id of ids) seen.push((await post(id, wrong)).status);
    return seen;
  };
  expect(await statuses(Array(11).fill("one"))).toEqual([...Array(10).fill(404), 429]);
  expect((await statuses(Array.from({ length: 20 }, (_, index) => `id-${index}`))).at(-1)).toBe(429);
});

test("activity shows creation, opening and cancelling to who may see the item", async () => {
  const [shared, personal] = [await newItem(owner), await newItem(owner, { vaultId: null })];
  for (const item of [shared, personal]) {
    const link = await share(owner, item.id);
    await open(link);
    await ask(owner, "DELETE", `/v1/secrets/${item.id}/shares/${link.id}`);
  }
  const events = (name: string) => [`cancel_share:${name}`, `open_share:${name}`, `share_secret:${name}`];
  const [mine, theirs] = [await callsOf(owner), await callsOf(reader)];
  for (const event of [...events(shared.name), ...events(personal.name)]) expect(mine).toContain(event);
  for (const event of events(shared.name)) expect(theirs).toContain(event);
  for (const event of events(personal.name)) expect(theirs).not.toContain(event);
});

test("logs carry neither the link nor what it opens", async () => {
  const printed: unknown[] = [];
  const spies = (["error", "warn", "log"] as const).map((level) =>
    spyOn(console, level).mockImplementation((...args) => void printed.push(...args)),
  );
  try {
    const item = await newItem(owner);
    const link = await share(owner, item.id);
    await open(link);
    await call(`/s/${link.id}`);
    await ask(owner, "DELETE", `/v1/secrets/${item.id}/shares/${link.id}`);
    const text = Bun.inspect(printed);
    expect(text).toContain("/s/:redacted");
    for (const secret of [link.id, link.key, await shareAccess(link.key), link.ciphertext, VALUE])
      expect(text).not.toContain(secret);
  } finally {
    for (const spy of spies) spy.mockRestore();
  }
});

test("the page is the same for every link, never cached, indexed or framed", async () => {
  const link = await share(owner, (await newItem(owner)).id);
  const [real, unknown] = [await call(`/s/${link.id}`), await call(`/s/${"x".repeat(22)}`)];
  expect([real.status, await real.text()]).toEqual([unknown.status, await unknown.text()]);
  for (const { headers } of [real, unknown]) {
    expect(headers.get("cache-control")).toBe("no-store");
    expect(headers.get("referrer-policy")).toBe("no-referrer");
    expect(headers.get("x-robots-tag")).toContain("noindex");
    expect(headers.get("x-frame-options")).toBe("DENY");
    const policy = headers.get("content-security-policy") ?? "";
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("connect-src 'self'");
    expect(policy).not.toContain("https:");
  }
  expect((await call("/")).headers.get("content-security-policy")).toContain("https:");
});

test("a card is a normal item with named fields", async () => {
  const fields = [
    { name: "cardholder", value: "ANA" },
    { name: "number", value: "5442000000006275" },
    { name: "expiry", value: "12/30" },
    { name: "securityCode", value: "123" },
  ];
  const card = await newItem(owner, { type: "card", fields, value: undefined });
  expect([card.type, card.fieldNames]).toEqual(["card", fields.map(({ name }) => name)]);
  expect((await ask(owner, "POST", `/v1/secrets/${card.id}/reveal`, {}, await unlocked(owner))).data).toEqual({
    fields,
  });
  const listed = await ask<Page<{ id: string }>>(owner, "GET", "/v1/secrets?type=card");
  expect(listed.data.items.map(({ id }) => id)).toEqual([card.id]);
  expect((await createItem(owner, { name: "flat-card", type: "card", value: "x" })).status).toBe(400);
});

const assignRole = async (memberId: string, role: string) =>
  ask(owner, "PATCH", `/v1/organizations/members/${memberId}`, { role }, await unlocked(owner));

const createVaultAs = async (name: string, level: "use" | "edit") => {
  const json = { name, color: "blue", access: [{ roleId: "member", level }] };
  return (await ask<{ id: string }>(owner, "POST", "/v1/secrets/vaults", json, await unlocked(owner))).data.id;
};

const setAccess = async (vault: string, level: "use" | "edit") => {
  const changed = await ask(
    owner,
    "PATCH",
    `/v1/secrets/vaults/${vault}`,
    { access: [{ roleId: "member", level }] },
    await unlocked(owner),
  );
  if (changed.error) throw new Error(changed.error.code);
};
