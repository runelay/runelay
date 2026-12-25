import { beforeAll, expect, spyOn, test } from "bun:test";
import type { AgentApiKeyView, AuditEventView, Page } from "@runelay/shared";
import { AGENT_KEY_ISSUE_MESSAGE } from "@/modules/api-keys/constants/api-key.constants";
import { deleteApiKey } from "@/modules/api-keys/services/api-key.service";
import { auth } from "@/modules/auth/lib/better-auth";
import { body, call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { createRole, joinTeam } from "../../../../test/team-helpers";

let account: TestAccount;

const issue = async (bearer: string, name: string) => {
  const response = await call("/v1/api-keys/agent", { method: "POST", bearer, json: { name } });
  return { status: response.status, ...(await body<AgentApiKeyView>(response)) };
};
const alive = async (bearer: string) => (await call("/v1/cli/status", { bearer })).status === 200;
const check = async (bearer: string, name: string, key: string) =>
  (
    await body<{ valid: boolean }>(
      await call("/v1/api-keys/agent/check", { method: "POST", bearer, json: { name, key } }),
    )
  ).data.valid;

beforeAll(async () => {
  account = await signUp("Issued Keys");
});

test("a key that was issued by another key cannot issue", async () => {
  const computer = await createApiKey(account, "laptop");
  const agent = await issue(computer.key, "Cursor · laptop");
  for (const name of ["Codex · laptop", "Cursor · laptop"]) {
    const refused = await issue(agent.data.key, name);
    expect(refused.status).toBe(403);
    expect(refused.error).toMatchObject({ code: "FORBIDDEN", message: AGENT_KEY_ISSUE_MESSAGE });
  }
  expect(await alive(agent.data.key)).toBe(true);
});

test("deleting a key deletes the agent keys it issued and no other", async () => {
  const lost = await createApiKey(account, "lost");
  const kept = await createApiKey(account, "kept");
  const lostAgent = await issue(lost.key, "Codex · lost");
  const keptAgent = await issue(kept.key, "Codex · kept");
  expect((await call(`/v1/api-keys/${lost.id}`, { method: "DELETE", cookie: account.cookie })).status).toBe(200);
  expect(await alive(lostAgent.data.key)).toBe(false);
  expect(await alive(keptAgent.data.key)).toBe(true);
  expect(await alive(kept.key)).toBe(true);
});

test("a key never replaces a same-named key it did not issue", async () => {
  const name = "Gemini · desk";
  const panel = await createApiKey(account, name);
  const first = await createApiKey(account, "desk-one");
  const second = await createApiKey(account, "desk-two");
  const theirs = await issue(first.key, name);
  const ours = await issue(second.key, name);
  expect([theirs.data.rotated, ours.data.rotated]).toEqual([0, 0]);
  for (const key of [panel.key, theirs.data.key, ours.data.key]) expect(await alive(key)).toBe(true);
  expect((await issue(first.key, name)).data.rotated).toBe(1);
  expect(await alive(theirs.data.key)).toBe(false);
  expect(await alive(ours.data.key)).toBe(true);
});

test("a key deleted while it issues leaves no agent key behind", async () => {
  const computer = await createApiKey(account, "racing");
  const create = auth.api.createApiKey;
  let born = "";
  const spy = spyOn(auth.api, "createApiKey").mockImplementationOnce((async (input: Parameters<typeof create>[0]) => {
    const made = await create(input);
    born = made.key;
    deleteApiKey(account.organizationId, computer.id);
    return made;
  }) as unknown as typeof create);
  try {
    const refused = await issue(computer.key, "Codex · racing");
    expect(refused.error?.code).toBe("API_KEY_NOT_FOUND");
    expect(await alive(born)).toBe(false);
  } finally {
    spy.mockRestore();
  }
});

test("the setup flow works: issue, run again, log in again, set up again", async () => {
  const name = "Claude Code · studio";
  const computer = await createApiKey(account, "studio");
  const agent = await issue(computer.key, name);
  expect(agent.status).toBe(201);
  expect(await check(computer.key, name, agent.data.key)).toBe(true);
  const rotated = await issue(computer.key, name);
  expect(rotated.data.rotated).toBe(1);
  expect(await alive(agent.data.key)).toBe(false);
  const relogged = await createApiKey(account, "studio");
  expect((await call("/v1/cli/key", { method: "DELETE", bearer: computer.key })).status).toBe(200);
  expect(await alive(rotated.data.key)).toBe(false);
  expect(await check(relogged.key, name, rotated.data.key)).toBe(false);
  const reissued = await issue(relogged.key, name);
  expect(reissued.status).toBe(201);
  expect(await alive(reissued.data.key)).toBe(true);
});

test("the history of someone else's key shows only the collection of each path", async () => {
  const { data: role } = await createRole(account, "Keeper", ["apiKeys.manage"]);
  const keeper = await joinTeam(account, "Keeper", role.id);
  const watched = await createApiKey(account, "watched");
  for (const path of ["/v1/skills/secret-skill", "/v1/sources/private-crm", "/v1/memories/hidden-note", "/v1/memories"])
    await call(path, { bearer: watched.key });
  const history = async (viewer: TestAccount, search = "") =>
    (
      await body<Page<AuditEventView>>(
        await call(`/v1/api-keys/${watched.id}/activity${search}`, { cookie: viewer.cookie }),
      )
    ).data.items
      .map(({ action }) => action)
      .sort();
  expect(await history(keeper)).toEqual([
    "GET /v1/memories",
    "GET /v1/memories/…",
    "GET /v1/skills/…",
    "GET /v1/sources/…",
  ]);
  expect(await history(keeper, "?query=private-crm")).toEqual([]);
  expect(await history(account)).toContain("GET /v1/sources/private-crm");
});
