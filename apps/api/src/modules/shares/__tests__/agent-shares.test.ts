import { beforeAll, beforeEach, expect, test } from "bun:test";
import type { AgentShareView, OpenedShareView, ShareKind, ShareView } from "@runelay/shared";
import { openShare, parseShareLink, shareAccess } from "@runelay/shared/share-crypto";
import { app } from "@/app";
import { resetRateLimits } from "@/modules/auth/services/rate-limit.service";
import { runCode } from "@/modules/gateway/services/execute.service";
import { SHARE_CREATE_LIMIT_PER_MINUTE } from "@/modules/shares/constants/share.constants";
import { setAgentSettings } from "../../../../test/agent-helpers";
import { body, createApiKey, resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import { ask } from "../../../../test/protection-helpers";

type Outcome = { data: AgentShareView | null; error: { code: string; message: string } | null };

type Agent = TestAccount & { keyId: string };

let owner: Agent;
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
  const output = await runCode(caller, `return await runelay.${method}(${JSON.stringify(args)});`, { allowWrites });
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

test("has no way to share a secret", async () => {
  const caller = { organizationId: owner.organizationId, apiKeyId: owner.keyId, viewerId: owner.userId };
  const output = await runCode(caller, "return typeof runelay.share_secret;", { allowWrites: true });
  expect(output.data?.result).toBe("undefined");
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
});
