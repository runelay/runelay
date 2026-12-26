import { beforeAll, describe, expect, test } from "bun:test";
import type { ActivityCallsPage } from "@runelay/shared";
import { db } from "@/db/connection";
import { KEY_NAMES_BACKFILL_SETTING } from "@/modules/activity/constants/activity.constants";
import { backfillApiKeyNames, recordToolCall } from "@/modules/activity/repositories/activity.repository";
import type { ToolCallRecord } from "@/modules/activity/types/activity.types";
import { updateSourceOwner, upsertSource } from "@/modules/sources/repositories/source.repository";
import { findSetting } from "@/modules/system/repositories/settings.repository";
import { withQueryFault } from "../../../../test/db-fault-helpers";
import { body, call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { joinTeam } from "../../../../test/team-helpers";

type Seed = Partial<ToolCallRecord> & { minutesAgo?: number };

let owner: TestAccount;
let teammate: TestAccount;
let codex: { id: string; key: string };
let cursor: { id: string; key: string };

const seed = ({ minutesAgo = 0, ...record }: Seed) => {
  const inserted = recordToolCall({
    organizationId: owner.organizationId,
    apiKeyId: null,
    callerUserId: owner.userId,
    source: "linear",
    tool: "search",
    ok: true,
    durationMs: 10,
    ...record,
  });
  if (inserted.error) throw new Error(inserted.error.message);
  db.query("UPDATE tool_calls SET created_at = ? WHERE id = ?").run(
    new Date(Date.now() - minutesAgo * 60_000).toISOString(),
    inserted.data.lastInsertRowid,
  );
};

const callsOf = async ({ cookie }: TestAccount, query = "") =>
  (await body<ActivityCallsPage>(await call(`/v1/activity/calls${query}`, { cookie }))).data;

beforeAll(async () => {
  owner = await signUp("Details Owner");
  teammate = await joinTeam(owner, "Details Teammate");
  codex = await createApiKey(owner, "Codex · Rota");
  cursor = await createApiKey(teammate, "Cursor");
  const { organizationId } = owner;
  upsertSource(organizationId, { name: "linear", config: { kind: "google", services: ["docs"] } });
  upsertSource(organizationId, { name: "gmail_owner", config: { kind: "google", services: ["gmail"] } });
  updateSourceOwner({ organizationId, name: "gmail_owner" }, owner.userId);
  seed({ apiKeyId: codex.id, tool: "first", durationMs: 10, minutesAgo: 9 });
  seed({ apiKeyId: codex.id, tool: "refused", ok: false, errorCode: "FORBIDDEN", durationMs: 20, minutesAgo: 8 });
  seed({
    apiKeyId: codex.id,
    tool: "waiting",
    ok: false,
    errorCode: "APPROVAL_REQUIRED",
    durationMs: 30,
    minutesAgo: 7,
  });
  seed({ apiKeyId: codex.id, tool: "broken", ok: false, durationMs: 40, minutesAgo: 6 });
  seed({ apiKeyId: cursor.id, callerUserId: teammate.userId, tool: "peer", durationMs: 50, minutesAgo: 5 });
  seed({ apiKeyId: codex.id, source: "gmail_owner", tool: "private", durationMs: 1000, minutesAgo: 4 });
  seed({ tool: "panel", durationMs: 60, minutesAgo: 3 });
});

describe("totals that travel with the first page", () => {
  test("come from the same answer as the list and count what the list counts", async () => {
    const page = await callsOf(owner, "?limit=2");
    expect(page.total).toBe(7);
    expect(page.stats).toEqual({
      calls: 7,
      errors: 3,
      errorRate: 0.4286,
      averageMs: 173,
      agents: 2,
      lastCallAt: page.items[0]?.createdAt ?? null,
    });
    expect((await callsOf(owner, "?limit=2&cursor=2")).stats).toBeNull();
  });

  test("follow every filter of the list", async () => {
    const failed = await callsOf(owner, "?status=error");
    expect(failed.stats).toMatchObject({ calls: failed.total, errors: 3, errorRate: 1, agents: 1 });
    const ofKey = await callsOf(owner, `?keyId=${cursor.id}`);
    expect(ofKey.stats).toMatchObject({ calls: 1, errors: 0, averageMs: 50, agents: 1 });
    const ofMember = await callsOf(owner, `?memberId=${teammate.userId}&query=peer`);
    expect(ofMember.stats).toMatchObject({ calls: ofMember.total, agents: 1 });
    const none = await callsOf(owner, "?query=nothing-here");
    expect(none.stats).toEqual({ calls: 0, errors: 0, errorRate: 0, averageMs: null, agents: 0, lastCallAt: null });
  });

  test("leave out what the viewer cannot see", async () => {
    const page = await callsOf(teammate);
    expect(page.items.map(({ tool }) => tool)).not.toContain("private");
    expect(page.stats).toMatchObject({ calls: page.total, errors: 3, averageMs: 35 });
    expect(page.total).toBe(6);
  });

  test("move together when a call arrives", async () => {
    const organization = await signUp("Details Live");
    const answer = async () => callsOf(organization);
    expect(await answer()).toMatchObject({ total: 0, stats: { calls: 0 } });
    recordToolCall({
      organizationId: organization.organizationId,
      apiKeyId: null,
      callerUserId: organization.userId,
      source: "linear",
      tool: "search",
      ok: true,
      durationMs: 5,
    });
    expect(await answer()).toMatchObject({ total: 1, stats: { calls: 1, averageMs: 5 } });
  });
});

describe("why a call failed", () => {
  test("keeps the refusal code of a failed call and nothing for the others", async () => {
    const { items } = await callsOf(owner, "?limit=50");
    expect(Object.fromEntries(items.map(({ tool, ok, errorCode }) => [tool, [ok, errorCode]]))).toMatchObject({
      first: [true, null],
      refused: [false, "FORBIDDEN"],
      waiting: [false, "APPROVAL_REQUIRED"],
      broken: [false, null],
    });
  });

  test("never stores a code for a call that worked", async () => {
    seed({ tool: "fine", errorCode: "FORBIDDEN" });
    const { items } = await callsOf(owner, "?query=fine");
    expect(items.map(({ ok, errorCode }) => [ok, errorCode])).toEqual([[true, null]]);
  });
});

describe("agent of a revoked key", () => {
  test("keeps the name it had, marked as revoked, and never the key itself", async () => {
    const organization = await signUp("Details Revoked");
    const { organizationId, userId, cookie } = organization;
    const key = await createApiKey(organization, "Claude Code · Loja");
    const unnamed = await createApiKey(organization, "Kept");
    const record = (apiKeyId: string, tool: string) =>
      recordToolCall({
        organizationId,
        apiKeyId,
        callerUserId: userId,
        source: "linear",
        tool,
        ok: true,
        durationMs: 1,
      });
    record(key.id, "named");
    record(key.id, "legacy");
    record(unnamed.id, "live");
    db.query("UPDATE tool_calls SET api_key_name = NULL WHERE organization_id = ? AND tool = 'legacy'").run(
      organizationId,
    );
    const before = await callsOf(organization);
    expect(before.items.every(({ keyRevoked }) => keyRevoked === false)).toBe(true);
    expect((await call(`/v1/api-keys/${key.id}`, { method: "DELETE", cookie })).status).toBe(200);
    const after = await callsOf(organization);
    expect(
      Object.fromEntries(after.items.map(({ tool, keyName, keyRevoked }) => [tool, [keyName, keyRevoked]])),
    ).toEqual({
      named: ["Claude Code · Loja", true],
      legacy: [null, true],
      live: ["Kept", false],
    });
    expect(JSON.stringify(after)).not.toContain(key.key);
    expect(after.stats?.agents).toBe(2);
  });

  test("a call without a key is not a revoked key", async () => {
    const { items } = await callsOf(owner, "?query=panel");
    expect(items.map(({ keyId, keyName, keyRevoked }) => [keyId, keyName, keyRevoked])).toEqual([[null, null, false]]);
  });

  test("the name is read only from a key of the same organization", async () => {
    const other = await signUp("Details Foreign");
    recordToolCall({
      organizationId: other.organizationId,
      apiKeyId: codex.id,
      callerUserId: other.userId,
      source: "linear",
      tool: "borrowed",
      ok: true,
      durationMs: 1,
    });
    const { items } = await callsOf(other);
    expect(items.map(({ keyName, keyRevoked }) => [keyName, keyRevoked])).toEqual([[null, true]]);
  });
});

describe("names of keys that called before names were kept", () => {
  const forget = () => db.query("DELETE FROM settings WHERE key = ?").run(KEY_NAMES_BACKFILL_SETTING);
  const namesOf = (organizationId: string) =>
    db
      .query<{ tool: string; name: string | null }, [string]>(
        "SELECT tool, api_key_name AS name FROM tool_calls WHERE organization_id = ? ORDER BY id",
      )
      .all(organizationId);

  test("are filled once from the key of the same organization, and survive its revocation", async () => {
    const organization = await signUp("Details Legacy");
    const stranger = await signUp("Details Stranger");
    const { organizationId, userId, cookie } = organization;
    const key = await createApiKey(organization, "Gemini · Loja");
    const record = (target: string, apiKeyId: string | null, tool: string) =>
      recordToolCall({
        organizationId: target,
        apiKeyId,
        callerUserId: userId,
        source: "linear",
        tool,
        ok: true,
        durationMs: 1,
      });
    record(organizationId, key.id, "old");
    record(organizationId, "revoked-long-ago", "gone");
    record(organizationId, null, "panel");
    record(stranger.organizationId, key.id, "foreign");
    db.query("UPDATE tool_calls SET api_key_name = NULL WHERE organization_id IN (?, ?)").run(
      organizationId,
      stranger.organizationId,
    );
    forget();
    expect(backfillApiKeyNames().data).toBeGreaterThanOrEqual(1);
    expect(namesOf(organizationId)).toEqual([
      { tool: "old", name: "Gemini · Loja" },
      { tool: "gone", name: null },
      { tool: "panel", name: null },
    ]);
    expect(namesOf(stranger.organizationId)).toEqual([{ tool: "foreign", name: null }]);

    db.query("UPDATE tool_calls SET api_key_name = NULL WHERE organization_id = ?").run(organizationId);
    expect(backfillApiKeyNames().data).toBe(0);
    expect(namesOf(organizationId)[0]).toEqual({ tool: "old", name: null });

    forget();
    const failed = withQueryFault((sql) => sql.startsWith("UPDATE tool_calls SET api_key_name"), backfillApiKeyNames);
    expect(failed.error?.code).toBe("STORAGE_FAILED");
    expect(findSetting(KEY_NAMES_BACKFILL_SETTING).data).toBeNull();
    expect(namesOf(organizationId)[0]).toEqual({ tool: "old", name: null });
    expect(backfillApiKeyNames().error).toBeNull();
    expect(findSetting(KEY_NAMES_BACKFILL_SETTING).data).not.toBeNull();
    expect((await call(`/v1/api-keys/${key.id}`, { method: "DELETE", cookie })).status).toBe(200);
    const { items } = await callsOf(organization, "?query=old");
    expect(items.map(({ keyName, keyRevoked }) => [keyName, keyRevoked])).toEqual([["Gemini · Loja", true]]);
  });
});
