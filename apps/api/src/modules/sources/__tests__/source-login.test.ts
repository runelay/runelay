import { afterAll, beforeAll, expect, test } from "bun:test";
import {
  type ApprovalView,
  type OAuthStartView,
  ok,
  type Page,
  type PolicyView,
  type SourceConfig,
  type SourceView,
} from "@runelay/shared";
import { db } from "@/db/connection";
import { catalogItem } from "@/modules/catalog/utils/catalog-index";
import { callTrackedTool } from "@/modules/gateway/services/tool-call.service";
import { completeLogin } from "@/modules/oauth/services/oauth.service";
import { findSource, upsertSource } from "@/modules/sources/repositories/source.repository";
import { body, call, signUp, type TestAccount } from "../../../../test/helpers";
import { GOOD_CODE, startFakeMcp, withEnv } from "../../../../test/sources-helpers";
import { joinTeam } from "../../../../test/team-helpers";

let owner: TestAccount;
let member: TestAccount;
const stops: (() => void)[] = [];

const create = async (account: TestAccount, name: string, url: string, visibility = "shared") =>
  expect(
    (
      await call("/v1/sources", {
        method: "POST",
        cookie: account.cookie,
        json: { name, config: { kind: "mcp", url, headers: {} }, visibility },
      })
    ).status,
  ).toBe(201);

const login = async (account: TestAccount, name: string) => {
  const response = await call(`/v1/sources/${name}/oauth`, { method: "POST", cookie: account.cookie });
  return { status: response.status, ...(await body<OAuthStartView>(response)) };
};

const remove = (account: TestAccount, name: string) =>
  call(`/v1/sources/${name}`, { method: "DELETE", cookie: account.cookie });

const lockedMcp = (authorizationServer: Record<string, unknown> = {}) => {
  const fake = startFakeMcp({ requireToken: true, authorizationServer });
  stops.push(fake.stop);
  return fake;
};

beforeAll(async () => {
  stops.push(withEnv("RUNELAY_ALLOW_PRIVATE_URLS", true));
  owner = await signUp("Login Owner");
  member = await joinTeam(owner, "Login Member");
});

afterAll(() => {
  for (const stop of stops.reverse()) stop();
});

test("a member cannot log a shared connection into their own account, even before the first login", async () => {
  const { mcpUrl } = lockedMcp();
  await create(owner, "team_login", mcpUrl);
  expect((await login(member, "team_login")).status).toBe(403);
  expect(findSource({ organizationId: owner.organizationId, name: "team_login" }).data?.oauth.login).toBeUndefined();
  expect((await login(owner, "team_login")).data.authorizationUrl).toContain("/authorize");
  await create(member, "own_login", mcpUrl, "private");
  expect((await login(member, "own_login")).data.authorizationUrl).toContain("/authorize");
});

test("an authorize address that is not https, or http on this machine, is refused", async () => {
  const refused = ["http://login.example/authorize", "http://127.0.0.1.evil.example/a", "http://10.0.0.1/a"];
  for (const [index, address] of refused.entries()) {
    const name = `odd_${index}`;
    await create(owner, name, lockedMcp({ authorization_endpoint: address }).mcpUrl);
    const started = await login(owner, name);
    expect(started.error?.code).toBe("OAUTH_FAILED");
    expect(started.data).toBeNull();
  }
  const accepted = [
    "https://login.example/authorize",
    "http://localhost:9/a",
    "http://127.8.0.1:9/a",
    "http://[::1]:9/a",
  ];
  for (const [index, address] of accepted.entries()) {
    const name = `good_${index}`;
    await create(owner, name, lockedMcp({ authorization_endpoint: address }).mcpUrl);
    expect((await login(owner, name)).data.authorizationUrl).toStartWith(address);
  }
});

test("a callback with a wrong state changes nothing in the connection", async () => {
  await create(owner, "stateful", lockedMcp().mcpUrl);
  await login(owner, "stateful");
  const key = { organizationId: owner.organizationId, name: "stateful" };
  const before = findSource(key).data;
  const completed = await completeLogin(key, "good-code", { nonce: "wrong", userId: owner.userId });
  expect(completed.error).not.toBeNull();
  expect(findSource(key).data).toEqual(before as never);
});

test("policies and open approvals follow a renamed connection", async () => {
  await create(owner, "bank_old", lockedMcp().mcpUrl);
  const policyFor = async (source: string) =>
    (
      await body<PolicyView>(
        await call("/v1/policies", {
          method: "POST",
          cookie: owner.cookie,
          json: { name: source, source, tool: "pay", action: "approve" },
        }),
      )
    ).data.id;
  const exact = await policyFor("bank_old");
  const prefix = await policyFor("bank_*");
  let paid = 0;
  const pay = (source: string) =>
    callTrackedTool(
      { organizationId: owner.organizationId, apiKeyId: null, viewerId: owner.userId },
      {
        name: "pay",
        source,
        description: "",
        inputSchema: { type: "object" },
        call: async () => {
          paid += 1;
          return ok(null);
        },
      },
      { amount: 1 },
    );
  const asked = await pay("bank_old");
  const approvalId = (asked.error?.details as { approvalId: string } | undefined)?.approvalId;
  const renamed = await call("/v1/sources/bank_old", {
    method: "PATCH",
    cookie: owner.cookie,
    json: { name: "vault" },
  });
  expect(renamed.status).toBe(200);
  const sourceOf = (id: string) =>
    db.query<{ source: string }, [string]>("SELECT source FROM tool_policies WHERE id = ?").get(id)?.source;
  expect([sourceOf(exact), sourceOf(prefix)]).toEqual(["vault", "bank_*"]);
  const approval = await call(`/v1/approvals/${approvalId}`, { cookie: owner.cookie });
  expect((await body<ApprovalView>(approval)).data.source).toBe("vault");
  expect((await pay("vault")).error?.code).toBe("APPROVAL_REQUIRED");
  expect(paid).toBe(0);
});

test("an approval shows the origin of the connection's address and nothing else of it", async () => {
  const configs: [string, SourceConfig, string | undefined][] = [
    [
      "seen_mcp",
      { kind: "mcp", url: "https://user:pw@mcp.example:8443/v1?key=hidden-value", headers: {} },
      "https://mcp.example:8443",
    ],
    [
      "seen_api",
      {
        kind: "openapi",
        spec: "{}",
        baseUrl: "https://api.example/v2?key=hidden-value",
        headers: { a: "hidden-value" },
        query: {},
      },
      "https://api.example",
    ],
    ["seen_cmd", { kind: "stdio", command: "npx", args: ["hidden-value"], env: {} }, undefined],
  ];
  for (const [name, config, origin] of configs) {
    upsertSource(owner.organizationId, { name, config });
    const policy = { name, source: name, tool: "go", action: "approve" };
    expect((await call("/v1/policies", { method: "POST", cookie: owner.cookie, json: policy })).status).toBe(201);
    const asked = await callTrackedTool(
      { organizationId: owner.organizationId, apiKeyId: null, viewerId: owner.userId },
      { name: "go", source: name, description: "", inputSchema: { type: "object" }, call: async () => ok(null) },
      {},
    );
    const id = (asked.error?.details as { approvalId: string } | undefined)?.approvalId;
    const single = await call(`/v1/approvals/${id}`, { cookie: owner.cookie });
    const text = await single.clone().text();
    expect(text).not.toContain("hidden-value");
    const view = (await body<ApprovalView>(single)).data;
    expect(view.sourceOrigin).toBe(origin as string);
    expect("sourceOrigin" in view).toBe(origin !== undefined);
    const listed = await body<Page<ApprovalView>>(await call("/v1/approvals?status=pending", { cookie: owner.cookie }));
    expect(listed.data.items.find((item) => item.id === id)?.sourceOrigin).toBe(origin as string);
  }
});

test("a new connection of someone who cannot share starts private and accepts their login", async () => {
  const { mcpUrl } = lockedMcp();
  const post = async (account: TestAccount, path: string, json: unknown) =>
    (await body<SourceView>(await call(path, { method: "POST", cookie: account.cookie, json }))).data;
  const config = { kind: "mcp", url: mcpUrl, headers: {} };
  const mine = await post(member, "/v1/sources", { name: "default_mine", config });
  expect(mine).toMatchObject({ visibility: "private", ownerId: member.userId, status: "needs_auth" });
  expect((await login(member, "default_mine")).data.authorizationUrl).toContain("/authorize");
  expect((await call("/v1/sources/default_mine", { cookie: owner.cookie })).status).toBe(404);
  const again = await post(member, "/v1/sources/default_mine/accounts", { name: "default_second" });
  expect(again.visibility).toBe("private");
  const team = await post(owner, "/v1/sources", { name: "default_team", config });
  expect(team.visibility).toBe("shared");
  const open = await post(member, "/v1/sources", { name: "asked_shared", config, visibility: "shared" });
  expect(open.visibility).toBe("shared");
  const refused = await login(member, "asked_shared");
  expect(refused.status).toBe(403);
  expect(refused.error?.message).toContain("conexão privada");
  expect(refused.error?.message).toContain("admin");
});

test("an import keeps new connections private to someone who cannot share and leaves the others as they are", async () => {
  const { mcpUrl } = lockedMcp();
  const config = { kind: "mcp", url: mcpUrl, headers: {} };
  const visibilityOf = async (account: TestAccount, name: string) =>
    (await body<SourceView[]>(await call("/v1/sources", { cookie: account.cookie }))).data.find(
      (view) => view.name === name,
    )?.visibility;
  const load = (account: TestAccount, names: string[]) =>
    call("/v1/sources/import", {
      method: "POST",
      cookie: account.cookie,
      json: { sources: names.map((name) => ({ name, config })) },
    });
  expect((await load(member, ["brought_member"])).status).toBe(200);
  expect(await visibilityOf(member, "brought_member")).toBe("private");
  expect(await visibilityOf(owner, "brought_member")).toBeUndefined();
  expect((await load(owner, ["brought_owner"])).status).toBe(200);
  expect(await visibilityOf(member, "brought_owner")).toBe("shared");
  await load(member, ["brought_owner"]);
  expect(await visibilityOf(owner, "brought_owner")).toBe("shared");
});

test("a member installs an OAuth connection from the catalog and logs it in", async () => {
  const item = catalogItem("linear");
  if (!item) throw new Error("missing item");
  const { url } = item;
  Object.assign(item, { url: lockedMcp().mcpUrl });
  try {
    const install = { method: "POST", cookie: member.cookie, json: { id: "linear" } };
    const installed = await body<SourceView>(await call("/v1/catalog/install", install));
    expect(installed.data).toMatchObject({ name: "linear", visibility: "private", status: "needs_auth" });
    const started = await login(member, "linear");
    const state = new URL(started.data.authorizationUrl ?? "").searchParams.get("state");
    await call(`/v1/oauth/callback?code=${GOOD_CODE}&state=${encodeURIComponent(state ?? "")}`, {
      cookie: member.cookie,
    });
    const view = await body<SourceView>(await call("/v1/sources/linear", { cookie: member.cookie }));
    expect(view.data.status).toBe("ok");
    const again = await body<SourceView>(await call("/v1/catalog/install", install));
    expect(again.data).toMatchObject({ name: "linear", visibility: "private" });
    expect((await remove(member, "linear")).status).toBe(200);
    const team = await body<SourceView>(await call("/v1/catalog/install", { ...install, cookie: owner.cookie }));
    expect(team.data).toMatchObject({ name: "linear", visibility: "shared" });
    for (const _ of [1, 2]) {
      const beside = await body<SourceView>(await call("/v1/catalog/install", install));
      expect(beside.data).toMatchObject({ name: "linear_2", visibility: "private", ownerId: member.userId });
    }
    expect((await login(member, "linear_2")).data.authorizationUrl).toContain("/authorize");
    const typed = { ...install, json: { id: "linear", name: "linear" } };
    expect((await body(await call("/v1/catalog/install", typed))).error?.code).toBe("ALREADY_EXISTS");
  } finally {
    Object.assign(item, { url });
  }
});

test("a person deletes their own private connection without permission to delete, and nothing else", async () => {
  const { mcpUrl } = lockedMcp();
  await create(member, "del_mine", mcpUrl, "private");
  await create(member, "del_shared", mcpUrl, "shared");
  await create(owner, "del_theirs", mcpUrl, "private");
  const exists = (name: string) => findSource({ organizationId: owner.organizationId, name }).error === null;
  expect((await remove(member, "del_shared")).status).toBe(403);
  expect((await call("/v1/sources/del_theirs", { cookie: member.cookie })).status).toBe(404);
  const hidden = await remove(member, "del_theirs");
  const missing = await remove(member, "del_missing");
  expect(hidden.status).toBe(403);
  expect(await hidden.text()).toBe(await missing.text());
  expect((await remove(member, "del_mine")).status).toBe(200);
  expect(["del_mine", "del_shared", "del_theirs"].map(exists)).toEqual([false, true, true]);
  expect((await remove(owner, "del_shared")).status).toBe(200);
});
