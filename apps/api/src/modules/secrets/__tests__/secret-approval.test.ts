import { Database } from "bun:sqlite";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type BunWebSocketData, websocket } from "@hono/bun";
import type { SecretRequestView, SecretView, UpdateSecretInput } from "@runelay/shared";
import { app } from "@/app";
import { env } from "@/config/env";
import { db } from "@/db/connection";
import { DATABASE_FILE } from "@/db/constants";
import { MIGRATIONS } from "@/db/schema";
import { runCode } from "@/modules/gateway/services/execute.service";
import { acquireSecretWaitSlot } from "@/modules/gateway/services/gateway-limits";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import { findOrCreatePendingRequest } from "@/modules/secrets/repositories/secret-request.repository";
import { createSecretWait } from "@/modules/secrets/services/secret-wait";
import type { SecretWaitOptions } from "@/modules/secrets/types/secret.types";
import { findSource } from "@/modules/sources/repositories/source.repository";
import { startMcpUpstream } from "../../../../test/gateway-helpers";
import { body, call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { withEnv } from "../../../../test/sources-helpers";
import { joinTeam } from "../../../../test/team-helpers";

type ReadResult = {
  data: { name: string; value: string } | null;
  error: { code: string; message: string; details?: { requestId: string; url: string } } | null;
};

const VALUE = "approval-value-1";
const IMPATIENT: SecretWaitOptions = { budgetMs: 0, pollMs: 5 };
const PATIENT: SecretWaitOptions = { budgetMs: 5_000, pollMs: 5 };

const loadConnection = (tag: string): Promise<typeof import("@/db/connection")> =>
  import(`../../../db/connection.ts?case=${tag}`);

let owner: TestAccount;
let key: { id: string; key: string };
let caller: GatewayCaller;
let sequence = 0;

const createSecret = async (approval?: SecretView["approval"], apiKeyIds = [key.id]) => {
  sequence += 1;
  const response = await call("/v1/secrets", {
    method: "POST",
    cookie: owner.cookie,
    json: { name: `approval-${sequence}`, value: VALUE, apiKeyIds, approval },
  });
  expect(response.status).toBe(201);
  return (await body<SecretView>(response)).data;
};

const patchSecret = async (id: string, json: UpdateSecretInput) => {
  const response = await call(`/v1/secrets/${id}`, { method: "PATCH", cookie: owner.cookie, json });
  expect(response.status).toBe(200);
};

const execute = async <T>(code: string, secretWait: SecretWaitOptions) => {
  const output = await runCode(caller, code, { allowWrites: true, secretWait });
  expect(output.error).toBeNull();
  return output.data?.result as T;
};

const read = (name: string, secretWait = IMPATIENT) =>
  execute<ReadResult>(`return await runelay.read_secret({ name: "${name}" });`, secretWait);

const pendingOf = async (secret: SecretView, account = owner) => {
  const response = await call("/v1/secrets/requests", { cookie: account.cookie });
  expect(response.status).toBe(200);
  const { items } = (await body<{ items: SecretRequestView[] }>(response)).data;
  return items.filter(({ secretName }) => secretName === secret.name);
};

const waitForPending = async (secret: SecretView) => {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const found = db
      .query<{ id: string }, [string]>("SELECT id FROM secret_requests WHERE secret_id = ? AND status = 'pending'")
      .get(secret.id);
    if (found) return found;
    await Bun.sleep(5);
  }
  throw new Error("no pending request");
};

const decide = (id: string, action: "approve" | "deny", account = owner) =>
  call(`/v1/secrets/requests/${id}/${action}`, { method: "POST", cookie: account.cookie });

const requestIdOf = (result: ReadResult) => {
  expect(result.data).toBeNull();
  expect(result.error?.code).toBe("APPROVAL_REQUIRED");
  return result.error?.details?.requestId ?? "";
};

const statusOf = (id: string) =>
  db.query<{ status: string }, [string]>("SELECT status FROM secret_requests WHERE id = ?").get(id)?.status;

beforeAll(async () => {
  owner = await signUp("Secret Approver");
  key = await createApiKey(owner, "approval-agent");
  caller = { organizationId: owner.organizationId, apiKeyId: key.id, viewerId: owner.userId };
});

describe("approval modes", () => {
  test("a new secret asks once per hour by default and never reads without asking", async () => {
    expect((await createSecret()).approval).toBe("hour");
    const open = await createSecret("never");
    expect(await read(open.name)).toEqual({ data: { name: open.name, value: VALUE }, error: null });
    expect(await pendingOf(open)).toEqual([]);
  });

  test("hour is reusable after one approval, until it expires", async () => {
    const secret = await createSecret("hour");
    const refused = await read(secret.name);
    const id = requestIdOf(refused);
    expect(refused.error?.details?.url).toBe(`${env.PUBLIC_URL}/secrets/requests/${id}`);
    expect(refused.error?.message).toContain(secret.name);
    expect(requestIdOf(await read(secret.name))).toBe(id);
    const approved = await decide(id, "approve");
    expect(approved.status).toBe(200);
    const view = (await body<SecretRequestView>(approved)).data;
    expect(view).toMatchObject({ status: "approved", apiKeyId: key.id, apiKeyName: "approval-agent" });
    const lifetime = Date.parse(view.expiresAt) - Date.parse(view.decidedAt ?? "");
    expect(lifetime).toBe(60 * 60_000);
    for (let count = 0; count < 2; count += 1) expect((await read(secret.name)).data?.value).toBe(VALUE);
    db.query("UPDATE secret_requests SET expires_at = ? WHERE id = ?").run(new Date(0).toISOString(), id);
    expect(requestIdOf(await read(secret.name))).not.toBe(id);
  });

  test("always is consumed by a single read", async () => {
    const secret = await createSecret("always");
    const id = requestIdOf(await read(secret.name));
    const view = (await body<SecretRequestView>(await decide(id, "approve"))).data;
    expect(Date.parse(view.expiresAt) - Date.parse(view.decidedAt ?? "")).toBe(5 * 60_000);
    expect((await read(secret.name)).data?.value).toBe(VALUE);
    expect(statusOf(id)).toBe("used");
    expect(requestIdOf(await read(secret.name))).not.toBe(id);
  });

  test("a refused or ungranted read is logged and an ungranted one creates no request", async () => {
    const ungranted = await createSecret("always", []);
    expect((await read(ungranted.name)).error?.code).toBe("FORBIDDEN");
    expect(await pendingOf(ungranted)).toEqual([]);
    const secret = await createSecret("always");
    requestIdOf(await read(secret.name));
    const row = db
      .query<{ ok: number }, [string]>("SELECT ok FROM tool_calls WHERE tool = ? ORDER BY id DESC LIMIT 1")
      .get(`read_secret:${secret.name}`);
    expect(row?.ok).toBe(0);
  });
});

describe("waiting for the decision", () => {
  test("approving while execute waits returns the value", async () => {
    const secret = await createSecret("hour");
    const reading = read(secret.name, PATIENT);
    const pending = await waitForPending(secret);
    expect((await decide(pending.id, "approve")).status).toBe(200);
    expect(await reading).toEqual({ data: { name: secret.name, value: VALUE }, error: null });
  });

  test("parallel reads share one request", async () => {
    const secret = await createSecret("hour");
    const reading = execute<ReadResult[]>(
      `const read = () => runelay.read_secret({ name: "${secret.name}" });
       return await Promise.all([read(), read(), read()]);`,
      PATIENT,
    );
    const pending = await waitForPending(secret);
    expect(await pendingOf(secret)).toHaveLength(1);
    await decide(pending.id, "approve");
    expect((await reading).map(({ data }) => data?.value)).toEqual([VALUE, VALUE, VALUE]);
  });

  test("the budget is shared by every read of the same execute", async () => {
    const first = await createSecret("always");
    const second = await createSecret("always");
    const startedAt = performance.now();
    const results = await execute<ReadResult[]>(
      `const both = () => Promise.all([
         runelay.read_secret({ name: "${first.name}" }),
         runelay.read_secret({ name: "${second.name}" }),
       ]);
       return [...(await both()), ...(await both()), ...(await both())];`,
      { budgetMs: 1_000, pollMs: 20 },
    );
    const elapsed = performance.now() - startedAt;
    expect(results.map(({ error }) => error?.code)).toEqual(Array(6).fill("APPROVAL_REQUIRED"));
    expect(elapsed).toBeGreaterThanOrEqual(990);
    expect(elapsed).toBeLessThan(1_900);
    expect(statusOf(requestIdOf(results[0] as ReadResult))).toBe("pending");
  });

  test("time outside a wait does not spend the budget and an abort stops it", async () => {
    const wait = createSecretWait({ budgetMs: 200, pollMs: 10 });
    wait.enter()?.();
    await Bun.sleep(250);
    const leave = wait.enter();
    expect(await wait.pause()).toBe(true);
    leave?.();
    const controller = new AbortController();
    const aborted = createSecretWait({ budgetMs: 60_000, pollMs: 60_000, signal: controller.signal });
    aborted.enter();
    const paused = aborted.pause();
    controller.abort();
    expect(await paused).toBe(false);
    expect(await aborted.pause()).toBe(false);
  });

  test("a disconnected client stops the wait and leaves the request pending", async () => {
    const secret = await createSecret("always");
    const controller = new AbortController();
    const reading = read(secret.name, { budgetMs: 60_000, pollMs: 60_000, signal: controller.signal });
    const pending = await waitForPending(secret);
    controller.abort();
    expect(requestIdOf(await reading)).toBe(pending.id);
    expect(statusOf(pending.id)).toBe("pending");
  });

  test("denying fails right away and silences new requests for five minutes", async () => {
    const secret = await createSecret("always");
    const reading = read(secret.name, PATIENT);
    const pending = await waitForPending(secret);
    expect((await decide(pending.id, "deny")).status).toBe(200);
    const denied = await reading;
    expect(denied.error?.code).toBe("FORBIDDEN");
    expect(denied.error?.message).toContain("denied");
    expect((await read(secret.name)).error?.code).toBe("FORBIDDEN");
    expect(await pendingOf(secret)).toEqual([]);
    const past = new Date(Date.now() - 6 * 60_000).toISOString();
    db.query("UPDATE secret_requests SET decided_at = ? WHERE id = ?").run(past, pending.id);
    expect(requestIdOf(await read(secret.name))).not.toBe(pending.id);
  });

  test("a new value during the wait drops the request and asks again", async () => {
    const secret = await createSecret("hour");
    const reading = read(secret.name, PATIENT);
    const stale = await waitForPending(secret);
    await patchSecret(secret.id, { value: "rotated-value" });
    expect((await decide(stale.id, "approve")).status).toBe(409);
    const fresh = await waitForPending(secret);
    await decide(fresh.id, "approve");
    expect((await reading).data?.value).toBe("rotated-value");
  });

  test("turning approval off during the wait lets the read through", async () => {
    const secret = await createSecret("always");
    const reading = read(secret.name, PATIENT);
    const pending = await waitForPending(secret);
    await patchSecret(secret.id, { approval: "never" });
    expect((await reading).data?.value).toBe(VALUE);
    expect(statusOf(pending.id)).toBe("expired");
  });

  test("losing the grant or the secret during the wait refuses the read", async () => {
    const ungranted = await createSecret("hour");
    const first = read(ungranted.name, PATIENT);
    await waitForPending(ungranted);
    await patchSecret(ungranted.id, { apiKeyIds: [] });
    expect((await first).error?.code).toBe("FORBIDDEN");
    const deleted = await createSecret("hour");
    const second = read(deleted.name, PATIENT);
    const pending = await waitForPending(deleted);
    await call(`/v1/secrets/${deleted.id}`, { method: "DELETE", cookie: owner.cookie });
    expect((await second).error?.code).toBe("FORBIDDEN");
    expect(statusOf(pending.id)).toBeUndefined();
  });

  test("changes drop an approval, but a rename or the same settings keep it", async () => {
    const secret = await createSecret("hour");
    const id = requestIdOf(await read(secret.name));
    await decide(id, "approve");
    await patchSecret(secret.id, { name: `${secret.name}-new`, apiKeyIds: [key.id], approval: "hour" });
    expect(statusOf(id)).toBe("approved");
    await patchSecret(secret.id, { approval: "always" });
    expect(statusOf(id)).toBe("expired");
    requestIdOf(await read(`${secret.name}-new`));
  });
});

describe("waiting slots", () => {
  const freeSlots = () => {
    const slots = Array.from({ length: 3 }, () => acquireSecretWaitSlot(owner.organizationId));
    for (const slot of slots) slot.data?.();
    return slots.filter((slot) => slot.error === null).length;
  };

  test("two executes wait, a third gets the link at once and others keep running", async () => {
    const [first, second, third] = [await createSecret("hour"), await createSecret("hour"), await createSecret("hour")];
    const waiting = [read(first.name, PATIENT), read(second.name, PATIENT)];
    const pending = [await waitForPending(first), await waitForPending(second)];
    const startedAt = performance.now();
    const refused = await read(third.name, { budgetMs: 60_000, pollMs: 60_000 });
    expect(performance.now() - startedAt).toBeLessThan(4_000);
    expect(statusOf(requestIdOf(refused))).toBe("pending");
    expect(await execute<number>("return 1 + 1;", IMPATIENT)).toBe(2);
    await decide(pending[0]?.id ?? "", "approve");
    await decide(pending[1]?.id ?? "", "deny");
    const [approved, denied] = await Promise.all(waiting);
    expect(approved?.data?.value).toBe(VALUE);
    expect(denied?.error?.code).toBe("FORBIDDEN");
    expect(freeSlots()).toBe(2);
  });

  test("a timeout and a disconnect release the slot", async () => {
    const secret = await createSecret("hour");
    requestIdOf(await read(secret.name, { budgetMs: 20, pollMs: 5 }));
    expect(freeSlots()).toBe(2);
    const controller = new AbortController();
    const reading = read(secret.name, { budgetMs: 60_000, pollMs: 60_000, signal: controller.signal });
    controller.abort();
    requestIdOf(await reading);
    expect(freeSlots()).toBe(2);
  });
});

describe("state of the key and old requests", () => {
  test("a key that expires or is disabled during the wait does not get the value", async () => {
    for (const change of ["expiresAt = '2020-01-01T00:00:00.000Z'", "enabled = 0"]) {
      const doomed = await createApiKey(owner, "expiring-agent");
      const secret = await createSecret("always", [doomed.id]);
      const reading = runCode(
        { ...caller, apiKeyId: doomed.id },
        `return await runelay.read_secret({ name: "${secret.name}" });`,
        { allowWrites: true, secretWait: PATIENT },
      );
      const pending = await waitForPending(secret);
      db.query(`UPDATE apikey SET ${change} WHERE id = ?`).run(doomed.id);
      await decide(pending.id, "approve");
      expect((await reading).data?.result).toMatchObject({ data: null, error: { code: "FORBIDDEN" } });
      expect(statusOf(pending.id)).not.toBe("used");
    }
  });

  test("creating a request prunes the owner's requests finished over 30 days ago", async () => {
    const secret = await createSecret("always");
    const old = requestIdOf(await read(secret.name));
    await decide(old, "deny");
    const recent = requestIdOf(await read((await createSecret("always")).name));
    const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60_000).toISOString();
    const age = db.query("UPDATE secret_requests SET decided_at = ?1, expires_at = ?1 WHERE id = ?2");
    age.run(daysAgo(31), old);
    age.run(daysAgo(29), recent);
    requestIdOf(await read(secret.name));
    expect(statusOf(old)).toBeUndefined();
    expect(statusOf(recent)).toBeDefined();
  });
});

describe("secret references in add_connection", () => {
  const upstream = startMcpUpstream();
  const restores: (() => void)[] = [];

  beforeAll(() => {
    restores.push(withEnv("RUNELAY_ALLOW_PRIVATE_URLS", true));
  });

  afterAll(() => {
    for (const restore of restores) restore();
    upstream.server.stop(true);
  });

  const add = (
    name: string,
    secretHeaders: Record<string, { secret: string }>,
    { secretWait = IMPATIENT, as = caller }: { secretWait?: SecretWaitOptions; as?: GatewayCaller } = {},
  ) => {
    const input = JSON.stringify({ name, kind: "mcp", url: upstream.url("/mcp"), secretHeaders });
    return runCode(as, `return await runelay.add_connection(${input});`, { allowWrites: true, secretWait }).then(
      ({ data }) => data?.result as { data: { status: string } | null; error: ReadResult["error"] },
    );
  };

  const recordedReads = (secret: SecretView) =>
    db
      .query<{ ok: number }, [string]>("SELECT ok FROM tool_calls WHERE tool = ? ORDER BY id")
      .all(`read_secret:${secret.name}`)
      .map(({ ok }) => ok);

  const headersOf = (name: string) => {
    const source = findSource({ organizationId: owner.organizationId, name });
    return source.data?.config.kind === "mcp" ? source.data.config.headers : null;
  };

  test("one approval covers the same secret in two fields", async () => {
    const secret = await createSecret("always");
    const refs = { "x-upstream": { secret: secret.name }, "x-copy": { secret: secret.name } };
    const refused = await add("gated_twice", refs);
    expect(refused.error?.code).toBe("APPROVAL_REQUIRED");
    const id = refused.error?.details?.requestId ?? "";
    expect(upstream.seenHeaders).not.toContainEqual({ "x-upstream": VALUE });
    await decide(id, "approve");
    expect((await add("gated_twice", refs)).data?.status).toBe("connected");
    expect(upstream.seenHeaders).toContainEqual({ "x-upstream": VALUE });
    expect(headersOf("gated_twice")).toEqual({ "x-upstream": VALUE, "x-copy": VALUE });
    expect(statusOf(id)).toBe("used");
    expect(await pendingOf(secret)).toEqual([]);
    expect(recordedReads(secret)).toEqual([0, 1]);
  });

  test("an approval is kept until every secret of the call is approved", async () => {
    const first = await createSecret("always");
    const second = await createSecret("always");
    const refs = { "x-upstream": { secret: first.name }, "x-second": { secret: second.name } };
    const refused = await add("gated_pair", refs);
    expect(refused.error?.code).toBe("APPROVAL_REQUIRED");
    const firstRequest = await waitForPending(first);
    const secondRequest = await waitForPending(second);
    for (const { id } of [firstRequest, secondRequest]) expect(refused.error?.message).toContain(id);
    await decide(firstRequest.id, "approve");
    expect((await add("gated_pair", refs)).error?.details?.requestId).toBe(secondRequest.id);
    expect(statusOf(firstRequest.id)).toBe("approved");
    await decide(secondRequest.id, "approve");
    expect((await add("gated_pair", refs)).data?.status).toBe("connected");
    expect([statusOf(firstRequest.id), statusOf(secondRequest.id)]).toEqual(["used", "used"]);
  });

  test("a taken name is refused before asking and again after the wait", async () => {
    const secret = await createSecret("always");
    const refs = { "x-upstream": { secret: secret.name } };
    expect((await add("taken_early", {})).data?.status).toBe("connected");
    expect((await add("taken_early", refs)).error?.code).toBe("ALREADY_EXISTS");
    expect(await pendingOf(secret)).toEqual([]);
    const adding = add("taken_late", refs, { secretWait: PATIENT });
    const pending = await waitForPending(secret);
    expect((await add("taken_late", {})).data?.status).toBe("connected");
    await decide(pending.id, "approve");
    expect((await adding).error?.code).toBe("ALREADY_EXISTS");
    expect(statusOf(pending.id)).toBe("approved");
  });

  test("losing the permission to create during the wait refuses and keeps the approval", async () => {
    const member = await joinTeam(owner, "Secret Connector");
    const memberKey = await createApiKey(member, "connector-agent");
    const created = await call("/v1/secrets", {
      method: "POST",
      cookie: member.cookie,
      json: { name: "connector-gated", value: VALUE, apiKeyIds: [memberKey.id], approval: "always" },
    });
    const secret = (await body<SecretView>(created)).data;
    const as = { organizationId: owner.organizationId, apiKeyId: memberKey.id, viewerId: member.userId };
    const adding = add("demoted", { "x-upstream": { secret: secret.name } }, { secretWait: PATIENT, as });
    const pending = await waitForPending(secret);
    db.query("UPDATE member SET role = 'viewer' WHERE userId = ? AND organizationId = ?").run(
      member.userId,
      owner.organizationId,
    );
    await decide(pending.id, "approve", member);
    expect((await adding).error?.code).toBe("FORBIDDEN");
    expect(statusOf(pending.id)).toBe("approved");
  });
});

describe("request routes", () => {
  test("show the request without the value and refuse a second decision", async () => {
    const secret = await createSecret("always");
    const id = requestIdOf(await read(secret.name));
    const response = await call(`/v1/secrets/requests/${id}`, { cookie: owner.cookie });
    const text = await response.text();
    expect(text).not.toContain(VALUE);
    expect(text).not.toContain("destinationShared");
    expect((JSON.parse(text) as { data: SecretRequestView }).data).toMatchObject({
      id,
      secretName: secret.name,
      organizationId: owner.organizationId,
      approval: "always",
      status: "pending",
      decidedAt: null,
    });
    expect((await decide(id, "deny")).status).toBe(200);
    expect((await decide(id, "approve")).status).toBe(409);
  });

  test("an expired request cannot be decided and leaves the list", async () => {
    const secret = await createSecret("always");
    const id = requestIdOf(await read(secret.name));
    db.query("UPDATE secret_requests SET expires_at = ? WHERE id = ?").run(new Date(0).toISOString(), id);
    expect(await pendingOf(secret)).toEqual([]);
    expect((await decide(id, "approve")).status).toBe(409);
    expect(statusOf(id)).toBe("expired");
  });

  test("other people get 404, even an admin of the same organization", async () => {
    const secret = await createSecret("always");
    const id = requestIdOf(await read(secret.name));
    const admin = await joinTeam(owner, "Secret Admin", "admin");
    const outsider = await signUp("Secret Outsider");
    for (const account of [admin, outsider]) {
      expect(await pendingOf(secret, account)).toEqual([]);
      expect((await call(`/v1/secrets/requests/${id}`, { cookie: account.cookie })).status).toBe(404);
      expect((await decide(id, "approve", account)).status).toBe(404);
      expect((await decide(id, "deny", account)).status).toBe(404);
    }
    expect(statusOf(id)).toBe("pending");
  });

  test("the active organization does not matter, membership does", async () => {
    const member = await joinTeam(owner, "Secret Member");
    const memberKey = await createApiKey(member, "member-agent");
    const created = await call("/v1/secrets", {
      method: "POST",
      cookie: member.cookie,
      json: { name: "member-gated", value: VALUE, apiKeyIds: [memberKey.id] },
    });
    const secret = (await body<SecretView>(created)).data;
    const memberCaller = { organizationId: owner.organizationId, apiKeyId: memberKey.id, viewerId: member.userId };
    await runCode(memberCaller, `return await runelay.read_secret({ name: "member-gated" });`, {
      allowWrites: true,
      secretWait: IMPATIENT,
    });
    db.query("UPDATE session SET activeOrganizationId = NULL WHERE userId = ?").run(member.userId);
    const [pending] = await pendingOf(secret, member);
    expect(pending?.organizationId).toBe(owner.organizationId);
    db.query("DELETE FROM member WHERE userId = ? AND organizationId = ?").run(member.userId, owner.organizationId);
    expect(await pendingOf(secret, member)).toEqual([]);
    expect((await decide(pending?.id ?? "", "approve", member)).status).toBe(404);
  });

  test("an api key gets 403 everywhere and no session gets 401", async () => {
    const secret = await createSecret("always");
    const id = requestIdOf(await read(secret.name));
    const attempts = [
      ["GET", "/v1/secrets/requests"],
      ["GET", "/v1/secrets/requests/stream"],
      ["GET", `/v1/secrets/requests/${id}`],
      ["POST", `/v1/secrets/requests/${id}/approve`],
      ["POST", `/v1/secrets/requests/${id}/deny`],
    ] as const;
    for (const [method, path] of attempts) {
      expect((await call(path, { method, bearer: key.key })).status).toBe(403);
      expect((await call(path, { method })).status).toBe(401);
    }
    const patched = await call(`/v1/secrets/${secret.id}`, {
      method: "PATCH",
      bearer: key.key,
      json: { approval: "never" },
    });
    expect(patched.status).toBe(403);
    expect(statusOf(id)).toBe("pending");
  });

  test("a decision sent from another origin is refused", async () => {
    const secret = await createSecret("always");
    const id = requestIdOf(await read(secret.name));
    const response = await app.request(`/v1/secrets/requests/${id}/approve`, {
      method: "POST",
      headers: { cookie: owner.cookie, origin: "http://localhost:9999" },
    });
    expect(response.status).toBe(403);
    expect(statusOf(id)).toBe("pending");
  });

  test("the stream refuses a plain request", async () => {
    expect((await call("/v1/secrets/requests/stream", { cookie: owner.cookie })).status).toBe(400);
  });

  test("revoking the key deletes its requests", async () => {
    const doomed = await createApiKey(owner, "doomed-agent");
    const secret = await createSecret("always", [doomed.id]);
    await runCode({ ...caller, apiKeyId: doomed.id }, `return await runelay.read_secret({ name: "${secret.name}" });`, {
      allowWrites: true,
      secretWait: IMPATIENT,
    });
    const [pending] = await pendingOf(secret);
    expect(pending?.apiKeyId).toBe(doomed.id);
    await call(`/v1/api-keys/${doomed.id}`, { method: "DELETE", cookie: owner.cookie });
    expect(statusOf(pending?.id ?? "")).toBeUndefined();
  });
});

test("deleting the organization deletes its requests", async () => {
  const founder = await signUp("Secret Founder");
  const slug = `secret-team-${crypto.randomUUID().slice(0, 8)}`;
  const team = await body<{ id: string }>(
    await call("/v1/organizations", { method: "POST", cookie: founder.cookie, json: { name: "Secret Team", slug } }),
  );
  const organizationId = team.data.id;
  await call("/v1/organizations/active", { method: "POST", cookie: founder.cookie, json: { organizationId } });
  const teamKey = await createApiKey(founder, "team-agent");
  await call("/v1/secrets", {
    method: "POST",
    cookie: founder.cookie,
    json: { name: "team-gated", value: VALUE, apiKeyIds: [teamKey.id] },
  });
  await runCode(
    { organizationId, apiKeyId: teamKey.id, viewerId: founder.userId },
    `return await runelay.read_secret({ name: "team-gated" });`,
    { allowWrites: true, secretWait: IMPATIENT },
  );
  const requests = () => db.query("SELECT 1 FROM secret_requests WHERE organization_id = ?").all(organizationId);
  expect(requests()).toHaveLength(1);
  const removed = await call(`/v1/organizations/${organizationId}`, { method: "DELETE", cookie: founder.cookie });
  expect(removed.status).toBe(200);
  expect(requests()).toHaveLength(0);
});

describe("request stream", () => {
  const server = Bun.serve<BunWebSocketData>({ port: 0, hostname: "127.0.0.1", fetch: app.fetch, websocket });
  const url = `ws://127.0.0.1:${server.port}/v1/secrets/requests/stream`;
  const origin = new URL(env.PUBLIC_URL).origin;

  afterAll(() => {
    server.stop(true);
  });

  const connect = async (headers: Record<string, string>) => {
    const socket = new WebSocket(url, { headers });
    const messages: unknown[] = [];
    socket.addEventListener("message", ({ data }) => messages.push(data));
    const opened = await new Promise<boolean>((resolve) => {
      socket.addEventListener("open", () => resolve(true));
      socket.addEventListener("error", () => resolve(false));
      socket.addEventListener("close", () => resolve(false));
    });
    return { socket, messages, opened };
  };

  const until = async (done: () => boolean) => {
    for (let attempt = 0; attempt < 400 && !done(); attempt += 1) await Bun.sleep(5);
    expect(done()).toBe(true);
  };

  test("sends changed on create, decision and drop, and answers ping", async () => {
    const { socket, messages, opened } = await connect({ cookie: owner.cookie, origin });
    expect(opened).toBe(true);
    socket.send("ping");
    await until(() => messages.includes("pong"));
    messages.length = 0;
    const secret = await createSecret("hour");
    const id = requestIdOf(await read(secret.name));
    await until(() => messages.length === 1);
    await decide(id, "approve");
    await until(() => messages.length === 2);
    await patchSecret(secret.id, { approval: "always" });
    await until(() => messages.length === 3);
    expect(new Set(messages)).toEqual(new Set(["changed"]));
    socket.close();
  });

  test("tells only the owner of the secret", async () => {
    const outsider = await signUp("Stream Outsider");
    const { socket, messages, opened } = await connect({ cookie: outsider.cookie });
    expect(opened).toBe(true);
    const secret = await createSecret("hour");
    requestIdOf(await read(secret.name));
    socket.send("ping");
    await until(() => messages.length > 0);
    expect(messages).toEqual(["pong"]);
    socket.close();
  });

  test("refuses another origin, an api key and no session", async () => {
    for (const headers of [
      { cookie: owner.cookie, origin: "https://evil.example" },
      { authorization: `Bearer ${key.key}` },
      { origin },
    ] as Record<string, string>[]) {
      expect((await connect(headers)).opened).toBe(false);
    }
  });
});

describe("idle timeout of the gateway", () => {
  const post = (timeout: (request: Request, seconds: number) => void) =>
    app.request(
      "/v1/mcp",
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${key.key}`,
          accept: "application/json, text/event-stream",
          "content-type": "application/json",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      },
      { timeout },
    );

  test("is extended for the request only when the server sets a short one", async () => {
    const seconds: number[] = [];
    const track = (_request: Request, value: number) => seconds.push(value);
    await post(track);
    const restore = withEnv("RUNELAY_IDLE_TIMEOUT_SECONDS", 10);
    try {
      await post(track);
    } finally {
      restore();
    }
    expect(seconds).toEqual([55]);
  });
});

test("an upgraded database asks for existing secrets once per hour and keeps a later choice", async () => {
  const dir = mkdtempSync(join(tmpdir(), "runelay-secret-approval-"));
  const version = MIGRATIONS.findIndex((sql) => sql.startsWith("ALTER TABLE user_secrets ADD COLUMN approval"));
  const old = new Database(join(dir, DATABASE_FILE), { create: true });
  for (const sql of MIGRATIONS.slice(0, version)) old.run(sql);
  old.run(`PRAGMA user_version = ${version}`);
  old.run(`INSERT INTO user_secrets (organization_id, id, name, sealed, owner_id)
    VALUES ('org', 'a', 'first', 's', 'u'), ('org', 'b', 'second', 's', 'u')`);
  old.close();
  const restore = withEnv("RUNELAY_DATA", dir);
  const approvals = (database: Database) =>
    database.query("SELECT id, approval FROM user_secrets ORDER BY id").values();
  try {
    const upgraded = await loadConnection("secret-approval");
    expect(approvals(upgraded.db)).toEqual([
      ["a", "hour"],
      ["b", "hour"],
    ]);
    expect(upgraded.db.query("SELECT 1 FROM secret_requests").get()).toBeNull();
    upgraded.db.run("UPDATE user_secrets SET approval = 'never' WHERE id = 'a'");
    upgraded.db.close();
    const restarted = await loadConnection("secret-approval-restart");
    expect(approvals(restarted.db)).toEqual([
      ["a", "never"],
      ["b", "hour"],
    ]);
    restarted.db.close();
  } finally {
    restore();
  }
});

test("a key keeps at most five live requests for a secret, so it cannot bury the others", async () => {
  const real = await createSecret("always");
  const noisy = await createSecret("always");
  expect((await read(real.name)).error?.code).toBe("APPROVAL_REQUIRED");
  const base = {
    organizationId: owner.organizationId,
    secretId: noisy.id,
    apiKeyId: key.id,
    ownerId: owner.userId,
    purpose: "read" as const,
  };
  for (let index = 0; index < 60; index += 1) {
    const times = {
      now: new Date(Date.now() + index).toISOString(),
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      pruneBefore: new Date(0).toISOString(),
    };
    expect(
      findOrCreatePendingRequest({ ...base, destination: `made-up-${index}.test`, destinationShared: true }, times)
        .error,
    ).toBeNull();
  }
  await Bun.sleep(70);
  expect((await pendingOf(noisy)).map(({ destination }) => destination)).toEqual(
    [59, 58, 57, 56, 55].map((index) => `made-up-${index}.test`),
  );
  expect(await pendingOf(real)).toHaveLength(1);
});

test("a key keeps at most twenty live requests, newest first, and other keys are not touched", async () => {
  const account = await signUp("Crowded");
  const [loud, quiet] = [await createApiKey(account, "loud"), await createApiKey(account, "quiet")];
  const ask = async (apiKey: { id: string }, name: string) => {
    const response = await call("/v1/secrets", {
      method: "POST",
      cookie: account.cookie,
      json: { name, value: VALUE, apiKeyIds: [apiKey.id], approval: "always" },
    });
    expect(response.status).toBe(201);
    const agent = { organizationId: account.organizationId, apiKeyId: apiKey.id, viewerId: account.userId };
    const code = `return await runelay.read_secret({ name: "${name}" });`;
    await runCode(agent, code, { allowWrites: true, secretWait: IMPATIENT });
  };
  await ask(quiet, "quiet-one");
  for (let index = 0; index < 23; index += 1) await ask(loud, `loud-${index}`);
  const response = await call("/v1/secrets/requests", { cookie: account.cookie });
  const { items } = (await body<{ items: SecretRequestView[] }>(response)).data;
  expect(items.map(({ secretName }) => secretName)).toEqual([
    ...Array.from({ length: 20 }, (_, index) => `loud-${22 - index}`),
    "quiet-one",
  ]);
});
