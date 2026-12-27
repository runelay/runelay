import { beforeAll, beforeEach, expect, test } from "bun:test";
import type {
  AgentShareView,
  OpenedShareView,
  SecretRequestView,
  SecretView,
  ShareKind,
  ShareView,
} from "@runelay/shared";
import { openShare, parseShareLink, shareAccess } from "@runelay/shared/share-crypto";
import { app } from "@/app";
import { db } from "@/db/connection";
import { resetRateLimits } from "@/modules/auth/services/rate-limit.service";
import { runCode } from "@/modules/gateway/services/execute.service";
import { SHARE_CREATE_LIMIT_PER_MINUTE } from "@/modules/shares/constants/share.constants";
import { setAgentSettings } from "../../../../test/agent-helpers";
import { body, createApiKey, resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import { ask, challengeFor, type Guarded, protect, unlocked } from "../../../../test/protection-helpers";

type Outcome = {
  data: AgentShareView | null;
  error: { code: string; message: string; details?: { requestId: string; url: string } } | null;
};

const IMPATIENT = { budgetMs: 0, pollMs: 5 };

type Agent = TestAccount & { keyId: string };

type Keeper = Agent & Guarded;

let owner: Agent;
let keeper: Keeper;
let sequence = 0;

const next = (prefix: string) => {
  sequence += 1;
  return `${prefix}-${sequence}`;
};

const asAgent = async (
  account: Agent,
  method: string,
  args: Record<string, unknown>,
  allowWrites = true,
): Promise<Outcome> => {
  const caller = { organizationId: account.organizationId, apiKeyId: account.keyId, viewerId: account.userId };
  const output = await runCode(caller, `return await runelay.${method}(${JSON.stringify(args)});`, {
    allowWrites,
    secretWait: IMPATIENT,
  });
  return output.data?.result as Outcome;
};

const linkOf = (url: string) => {
  const link = parseShareLink(new URL(url));
  if (!link) throw new Error(`not a share link: ${url}`);
  return link;
};

const open = async (url: string, kind: ShareKind) => {
  const link = linkOf(url);
  const response = await app.request(`/v1/shares/${link.id}/open`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ access: await shareAccess(link.key), confirm: true }),
  });
  if (response.status !== 200) return null;
  const { data } = await body<OpenedShareView>(response);
  return data.sealed ? openShare(link, kind, data.sealed) : null;
};

const newMemory = async (account: TestAccount = owner) => {
  const slug = next("memory");
  await ask(account, "POST", "/v1/memories", {
    slug,
    name: "Pricing",
    description: "",
    type: "project",
    body: "words",
  });
  return slug;
};

const newAgent = async (name: string, shares: boolean): Promise<Agent> => {
  const account = await signUp(name);
  if (shares) await setAgentSettings(account, { agentItemsVisibility: "shared" });
  return { ...account, keyId: (await createApiKey(account, `${name} key`)).id };
};

beforeAll(async () => {
  resetDatabase();
  owner = await newAgent("Agent sharer", true);
  const guarded = await newAgent("Secret keeper", true);
  keeper = { ...(await protect(guarded)), keyId: guarded.keyId };
});

beforeEach(() => resetRateLimits());

test("shares a memory by link that opens on the public page and shows in the panel", async () => {
  const slug = await newMemory();
  const shared = await asAgent(owner, "share_memory", { slug });
  expect(shared.error).toBeNull();
  expect(shared.data).toMatchObject({ kind: "memory", name: slug, oneTime: false });
  const url = shared.data?.url ?? "";
  expect(await open(url, "memory")).toEqual({ name: "Pricing", description: "", type: "project", body: "words" });
  const listed = await ask<ShareView[]>(owner, "GET", `/v1/memories/${slug}/shares`);
  expect(listed.data.map(({ id }) => id)).toEqual([linkOf(url).id]);
  const calls = db
    .query<{ tool: string; privateOwnerId: string | null }, [string]>(
      "SELECT tool, private_owner_id AS privateOwnerId FROM tool_calls WHERE organization_id = ? AND tool LIKE 'agent_share:%'",
    )
    .all(owner.organizationId);
  expect(calls).toEqual([{ tool: "agent_share:memory", privateOwnerId: owner.userId }]);
  const stored = JSON.stringify(db.query("SELECT * FROM tool_calls").all());
  expect(stored).not.toContain(linkOf(url).key);
});

test("shares a skill with its files, once when asked", async () => {
  const slug = next("skill");
  const files = [{ path: "docs/steps.md", content: "step one" }];
  await ask(owner, "POST", "/v1/skills", {
    slug,
    name: "Pricing",
    description: "Price a SaaS",
    body: "interview",
    files,
  });
  const shared = await asAgent(owner, "share_skill", { slug, oneTime: true, validity: "1d" });
  expect(shared.data?.oneTime).toBe(true);
  const url = shared.data?.url ?? "";
  expect(await open(url, "skill")).toEqual({ name: "Pricing", description: "Price a SaaS", body: "interview", files });
  expect(await open(url, "skill")).toBeNull();
});

test("needs execute_write and an item the key owner can edit", async () => {
  const slug = await newMemory();
  expect((await asAgent(owner, "share_memory", { slug }, false)).error?.code).toBe("FORBIDDEN");
  expect((await asAgent(owner, "share_memory", { slug, validity: "none" })).error?.code).toBe("INVALID_INPUT");
  expect((await asAgent(owner, "share_memory", { slug: "missing-one" })).error?.code).toBe("MEMORY_NOT_FOUND");
  const stranger = await newAgent("Stranger", true);
  expect((await asAgent(stranger, "share_memory", { slug })).error?.code).toBe("MEMORY_NOT_FOUND");
});

test("stays off until the person lets agents share items", async () => {
  const quiet = await newAgent("Quiet", false);
  const slug = await newMemory(quiet);
  expect((await asAgent(quiet, "share_memory", { slug })).error?.code).toBe("AGENT_SHARING_DISABLED");
  expect(await ask<ShareView[]>(quiet, "GET", `/v1/memories/${slug}/shares`)).toMatchObject({ data: [] });
});

test("refuses a skill turned off for agents", async () => {
  const slug = next("skill");
  await ask(owner, "POST", "/v1/skills", { slug, name: "Off", description: "", body: "x", enabled: false });
  expect((await asAgent(owner, "share_skill", { slug })).error?.code).toBe("SKILL_DISABLED");
});

const newSecret = async (
  agent: Agent,
  approval: SecretView["approval"],
  content: Record<string, unknown> = { value: "s3cret-value" },
) => {
  const name = next("secret");
  const created = await ask<SecretView>(agent, "POST", "/v1/secrets", {
    name,
    ...content,
    apiKeyIds: [agent.keyId],
    approval,
  });
  return created.data;
};

const approve = async (agent: Keeper, id: string) =>
  ask<SecretRequestView>(agent, "POST", `/v1/secrets/requests/${id}/approve`, undefined, await unlocked(agent));

const requestOf = (outcome: Outcome) => {
  expect(outcome.data).toBeNull();
  expect(outcome.error?.code).toBe("APPROVAL_REQUIRED");
  return outcome.error?.details?.requestId ?? "";
};

const statusOf = (id: string) =>
  db.query<{ status: string }, [string]>("SELECT status FROM secret_requests WHERE id = ?").get(id)?.status;

const requestsOf = (secret: SecretView) =>
  db
    .query<{ count: number }, [string]>("SELECT COUNT(*) AS count FROM secret_requests WHERE secret_id = ?")
    .get(secret.id)?.count;

test("a secret link needs its own approval, even for a secret read without one, and works once", async () => {
  const secret = await newSecret(keeper, "never");
  const asked = requestOf(await asAgent(keeper, "share_secret", { name: secret.name }));
  const view = await ask<SecretRequestView>(keeper, "GET", `/v1/secrets/requests/${asked}`);
  expect(view.data).toMatchObject({ purpose: "share", status: "pending", secretName: secret.name });
  expect((await approve(keeper, asked)).data.status).toBe("approved");
  const shared = await asAgent(keeper, "share_secret", { name: secret.name, validity: "1h" });
  expect(shared.error).toBeNull();
  expect(shared.data).toMatchObject({ kind: "secret", name: secret.name, oneTime: true });
  const lasts = Date.parse(shared.data?.expiresAt ?? "") - Date.now();
  expect(lasts).toBeGreaterThan(0);
  expect(lasts).toBeLessThanOrEqual(60 * 60_000);
  expect(statusOf(asked)).toBe("used");
  const url = shared.data?.url ?? "";
  expect(await open(url, "secret")).toEqual({ name: secret.name, type: "key", value: "s3cret-value" });
  expect(await open(url, "secret")).toBeNull();
  const again = requestOf(await asAgent(keeper, "share_secret", { name: secret.name }));
  expect(again).not.toBe(asked);
});

test("read approvals and link approvals never cover each other", async () => {
  const secret = await newSecret(keeper, "hour");
  const read = `return await runelay.read_secret({ name: "${secret.name}" });`;
  const caller = { organizationId: keeper.organizationId, apiKeyId: keeper.keyId, viewerId: keeper.userId };
  const readOnce = async () =>
    (await runCode(caller, read, { allowWrites: true, secretWait: IMPATIENT })).data?.result as Outcome;
  const readRequest = requestOf(await readOnce());
  await approve(keeper, readRequest);
  expect((await readOnce()).error).toBeNull();
  const shareRequest = requestOf(await asAgent(keeper, "share_secret", { name: secret.name }));
  expect(shareRequest).not.toBe(readRequest);
  await approve(keeper, shareRequest);
  expect((await readOnce()).error).toBeNull();
  expect(statusOf(shareRequest)).toBe("approved");
  expect((await asAgent(keeper, "share_secret", { name: secret.name })).error).toBeNull();
  expect(statusOf(readRequest)).toBe("approved");
});

test("a denied link leaves reading the secret alone", async () => {
  const secret = await newSecret(keeper, "never");
  const asked = requestOf(await asAgent(keeper, "share_secret", { name: secret.name }));
  await ask(keeper, "POST", `/v1/secrets/requests/${asked}/deny`);
  expect((await asAgent(keeper, "share_secret", { name: secret.name })).error?.code).toBe("FORBIDDEN");
  const caller = { organizationId: keeper.organizationId, apiKeyId: keeper.keyId, viewerId: keeper.userId };
  const output = await runCode(caller, `return await runelay.read_secret({ name: "${secret.name}" });`, {
    allowWrites: true,
    secretWait: IMPATIENT,
  });
  expect((output.data?.result as { data: { value: string } } | undefined)?.data.value).toBe("s3cret-value");
});

test("shares every field of a secret with fields", async () => {
  const fields = [
    { name: "API_URL", value: "https://example.test" },
    { name: "API_TOKEN", value: "t0ken" },
  ];
  const secret = await newSecret(keeper, "always", { type: "env", fields });
  await approve(keeper, requestOf(await asAgent(keeper, "share_secret", { name: secret.name })));
  const shared = await asAgent(keeper, "share_secret", { name: secret.name });
  expect(await open(shared.data?.url ?? "", "secret")).toEqual({ name: secret.name, type: "env", fields });
});

test("a secret link needs the person to have protection, and its approval an unlocked session", async () => {
  const secret = await newSecret(owner, "never");
  expect((await asAgent(owner, "share_secret", { name: secret.name })).error?.code).toBe("PROTECTION_REQUIRED");
  expect(requestsOf(secret)).toBe(0);
  const guarded = await newSecret(keeper, "never");
  const asked = requestOf(await asAgent(keeper, "share_secret", { name: guarded.name }));
  const locked = await ask(keeper, "POST", `/v1/secrets/requests/${asked}/approve`);
  expect([locked.status, locked.error?.code]).toEqual([403, "UNLOCK_REQUIRED"]);
  expect(statusOf(asked)).toBe("pending");
});

test("a link is approved only in the panel, never by a device, and needs protection still on", async () => {
  const base = await newAgent("Device keeper", true);
  const guarded: Keeper = { ...(await protect(base)), keyId: base.keyId };
  const secret = await newSecret(guarded, "always");
  const asked = requestOf(await asAgent(guarded, "share_secret", { name: secret.name }));
  const challenge = await challengeFor(guarded, { action: "approve", requestId: asked });
  expect([challenge.status, challenge.error?.code]).toEqual([403, "FORBIDDEN"]);
  const proof = { challengeId: crypto.randomUUID(), signature: "AAAA" };
  const signed = await ask(guarded, "POST", `/v1/secrets/requests/${asked}/approve`, proof, await unlocked(guarded));
  expect([signed.status, signed.error?.code]).toEqual([403, "FORBIDDEN"]);
  db.query("UPDATE user_protection SET enabled_at = NULL WHERE user_id = ?").run(guarded.userId);
  const approved = await ask(guarded, "POST", `/v1/secrets/requests/${asked}/approve`);
  expect([approved.status, approved.error?.code]).toEqual([403, "PROTECTION_REQUIRED"]);
  expect(statusOf(asked)).toBe("pending");
});

test("a secret link asks nothing when it cannot be made", async () => {
  const secret = await newSecret(keeper, "never");
  expect((await asAgent(keeper, "share_secret", { name: secret.name }, false)).error?.code).toBe("FORBIDDEN");
  for (const validity of ["none", "30d"])
    expect((await asAgent(keeper, "share_secret", { name: secret.name, validity })).error?.code).toBe("INVALID_INPUT");
  expect((await asAgent(keeper, "share_secret", { name: "not-granted" })).error?.code).toBe("FORBIDDEN");
  const quiet = await newAgent("Quiet secrets", false);
  const hidden = await newSecret(quiet, "never");
  expect((await asAgent(quiet, "share_secret", { name: hidden.name })).error?.code).toBe("AGENT_SHARING_DISABLED");
  await ask(keeper, "PATCH", "/v1/settings/sharing", { shareLinks: false }, await unlocked(keeper));
  expect((await asAgent(keeper, "share_secret", { name: secret.name })).error?.code).toBe("SHARE_LINKS_DISABLED");
  await ask(keeper, "PATCH", "/v1/settings/sharing", { shareLinks: true }, await unlocked(keeper));
  expect(requestsOf(secret)).toBe(0);
  expect(requestsOf(hidden)).toBe(0);
});

test("follows the organization switch and the per person limit of new links", async () => {
  const slug = await newMemory();
  await ask(owner, "PATCH", "/v1/settings/sharing", { shareLinks: false });
  expect((await asAgent(owner, "share_memory", { slug })).error?.code).toBe("SHARE_LINKS_DISABLED");
  await ask(owner, "PATCH", "/v1/settings/sharing", { shareLinks: true });
  resetRateLimits();
  for (let made = 0; made < SHARE_CREATE_LIMIT_PER_MINUTE; made += 1)
    expect((await asAgent(owner, "share_memory", { slug, oneTime: true })).error).toBeNull();
  expect((await asAgent(owner, "share_memory", { slug })).error?.code).toBe("RATE_LIMITED");
}, 30_000);
