import { afterEach, beforeAll, beforeEach, expect, setSystemTime, spyOn, test } from "bun:test";
import type { CatalogInstallView, CatalogPageView, CatalogView, SourceView } from "@runelay/shared";
import { env } from "@/config/env";
import { db } from "@/db/connection";
import {
  PUBLIC_CATALOG_MAX_BYTES,
  PUBLIC_CATALOG_SETTING_KEY,
  PUBLIC_CATALOG_STATE_SETTING_KEY,
  PUBLIC_CATALOG_TTL_MS,
  PUBLIC_CATALOG_URL,
} from "@/modules/catalog/constants/public-catalog.constants";
import {
  refreshPublicCatalog,
  resetPublicCatalog,
  startPublicCatalog,
} from "@/modules/catalog/services/public-catalog.service";
import { envelope, openApiEntry, publicEntry, publicSection } from "@/modules/catalog/utils/__tests__/public-fixtures";
import { catalogItems, catalogMeta } from "@/modules/catalog/utils/catalog-index";
import { CODEMODE_MESSAGES } from "@/modules/gateway/constants/codemode.constants";
import { installCatalog, searchCatalog } from "@/modules/gateway/services/agent-connections.service";
import { findSource } from "@/modules/sources/repositories/source.repository";
import { hashUrl } from "@/modules/sources/utils/url-hash";
import { storeSetting } from "@/modules/system/repositories/settings.repository";
import { body, call, signUp, type TestAccount } from "../../../../../test/helpers";
import { withEnv } from "../../../../../test/sources-helpers";
import { createRole, joinTeam } from "../../../../../test/team-helpers";

const NOW = new Date("2026-12-23T12:00:00Z").getTime();
const PAGE = { cursor: 0, limit: 50 };
const SPEC = "https://specs.example.org/api.json";

let account: TestAccount;
let restores: (() => void)[] = [];

type Respond = (input: string, init: RequestInit | undefined) => Promise<Response>;

const mockFetch = (respond: Respond) => {
  const spy = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign((input: string | URL | Request, init?: RequestInit) => respond(String(input), init), {
      preconnect: globalThis.fetch.preconnect,
    }),
  );
  restores.push(() => spy.mockRestore());
  return spy;
};

const serve =
  (items: unknown[], headers: Record<string, string> = {}): Respond =>
  async (input) =>
    input === env.RUNELAY_CATALOG_URL
      ? Response.json(envelope(items), { headers })
      : new Response("down", { status: 502 });

const offline: Respond = () => Promise.reject(new Error("offline"));

const list = async (search = "") =>
  (await body<CatalogPageView>(await call(`/v1/catalog?${search}`, { cookie: account.cookie }))).data;

const idsOf = (view: CatalogView) => view.sections.flatMap((section) => section.items.map((item) => item.id));

const ids = async (search = "") => idsOf(await list(search));

const install = (json: Record<string, unknown>) =>
  call("/v1/catalog/install", { method: "POST", cookie: account.cookie, json });

const stored = (name: string) => findSource({ organizationId: account.organizationId, name }).data;

const later = (times = 1) => setSystemTime(NOW + times * PUBLIC_CATALOG_TTL_MS);

const settled = () => new Promise((resolve) => setTimeout(resolve, 5));

beforeAll(async () => {
  account = await signUp("Catalog Owner");
});

beforeEach(() => {
  setSystemTime(NOW);
  db.run("DELETE FROM settings WHERE key IN (?, ?)", [PUBLIC_CATALOG_SETTING_KEY, PUBLIC_CATALOG_STATE_SETTING_KEY]);
  db.run("DELETE FROM sources");
  restores = [
    withEnv("RUNELAY_COMMUNITY_CATALOG", true),
    withEnv("RUNELAY_CATALOG_URL", "https://catalog.example.org/public"),
    withEnv("RUNELAY_ALLOW_PRIVATE_URLS", true),
  ];
  resetPublicCatalog();
});

afterEach(() => {
  for (const restore of restores.reverse()) restore();
  resetPublicCatalog();
  setSystemTime();
});

test("replaces the built-in list and revalidates with the ETag only after ten minutes", async () => {
  const spy = mockFetch(serve([publicEntry()], { etag: 'W/"one"' }));
  await refreshPublicCatalog();
  expect(await ids()).toEqual(["acme"]);
  await refreshPublicCatalog();
  expect(spy).toHaveBeenCalledTimes(1);
  expect(new Headers(spy.mock.calls[0]?.[1]?.headers).has("if-none-match")).toBe(false);

  later();
  const unchanged = mockFetch(async () => new Response(null, { status: 304 }));
  await refreshPublicCatalog();
  await refreshPublicCatalog();
  expect(unchanged.mock.calls.length).toBeGreaterThan(0);
  const calls = unchanged.mock.calls.length;
  expect(new Headers(unchanged.mock.calls.at(-1)?.[1]?.headers).get("if-none-match")).toBe('W/"one"');
  expect(await ids()).toEqual(["acme"]);
  expect(unchanged).toHaveBeenCalledTimes(calls);

  later(2);
  mockFetch(serve([publicEntry({ id: "next" })]));
  await refreshPublicCatalog();
  expect(await ids()).toEqual(["next"]);
});

test("opens and searches at once while a single refresh is pending", async () => {
  const pending = Promise.withResolvers<Response>();
  const spy = mockFetch(() => pending.promise);
  const opened = await Promise.all([ids("query=linear"), ids(), ids()]);
  expect(opened[0]).toEqual(["linear"]);
  expect(spy).toHaveBeenCalledTimes(1);
  pending.resolve(Response.json(envelope([publicEntry()])));
  await refreshPublicCatalog();
  expect(await ids()).toEqual(["acme"]);
});

test("a restart starts from the stored copy, offline and without asking again too soon", async () => {
  mockFetch(serve([publicEntry()], { etag: '"one"' }));
  await refreshPublicCatalog();
  resetPublicCatalog();
  const spy = mockFetch(offline);
  const before = spy.mock.calls.length;
  startPublicCatalog();
  await settled();
  expect(spy.mock.calls.length).toBe(before);
  expect(await ids()).toEqual(["acme"]);
  resetPublicCatalog();
  later();
  startPublicCatalog();
  await settled();
  expect(spy.mock.calls.length).toBe(before + 1);
  expect(new Headers(spy.mock.calls.at(-1)?.[1]?.headers).get("if-none-match")).toBe('"one"');
  expect(await ids()).toEqual(["acme"]);
});

test("keeps the last copy when the answer fails, is too big, newer or something else", async () => {
  mockFetch(serve([publicEntry()]));
  await refreshPublicCatalog();
  const failures: Respond[] = [
    offline,
    async () => new Response("down", { status: 502 }),
    async () => new Response("missing", { status: 404 }),
    async () => new Response("<html>"),
    async () => Response.json(null),
    async () => Response.json(envelope([publicEntry({ id: "two" })], 2)),
    async () => Response.json(envelope([publicEntry({ url: "http://plain.example.org" })])),
    async () =>
      Response.json({ ...envelope([publicEntry({ id: "big" })]), padding: "x".repeat(PUBLIC_CATALOG_MAX_BYTES) }),
  ];
  for (const [index, failure] of failures.entries()) {
    later(index + 1);
    const spy = mockFetch(failure);
    await refreshPublicCatalog();
    expect(spy).toHaveBeenCalled();
    expect(await ids()).toEqual(["acme"]);
  }
});

test("waits what a 429 asks for", async () => {
  const spy = mockFetch(async () => new Response(null, { status: 429, headers: { "retry-after": "3600" } }));
  await refreshPublicCatalog();
  later(5);
  await refreshPublicCatalog();
  expect(spy).toHaveBeenCalledTimes(1);
  later(6);
  await refreshPublicCatalog();
  expect(spy).toHaveBeenCalledTimes(2);
});

test("uses the built-in list on a first run offline and when the stored copy is broken", async () => {
  mockFetch(offline);
  for (const text of [null, "{broken", "{}"]) {
    resetPublicCatalog();
    if (text) storeSetting(PUBLIC_CATALOG_SETTING_KEY, text);
    startPublicCatalog();
    await settled();
    expect(await ids("limit=100")).toContain("linear");
  }
});

test("never asks for the catalog when RUNELAY_COMMUNITY_CATALOG is off", async () => {
  restores.push(withEnv("RUNELAY_COMMUNITY_CATALOG", false));
  storeSetting(PUBLIC_CATALOG_SETTING_KEY, JSON.stringify(envelope([publicEntry()])));
  const spy = mockFetch(serve([publicEntry()]));
  startPublicCatalog();
  expect(await ids("query=linear")).toEqual(["linear"]);
  expect((await install({ id: "acme" })).status).toBe(404);
  expect(spy).not.toHaveBeenCalled();
});

test("pages, searches, filters and counts on the server", async () => {
  const entries = Array.from({ length: 150 }, (_, index) =>
    publicEntry({
      id: `item_${index}`,
      url: `https://mcp${index}.example.org/mcp`,
      category: index % 3 === 0 ? "data" : "sales",
      name: { "pt-BR": `Conexão ${index}`, en: `Link ${index}` },
    }),
  );
  mockFetch(async () =>
    Response.json({
      data: { version: 1, sections: [publicSection(entries.slice(0, 40)), publicSection(entries.slice(40), "sales")] },
      error: null,
    }),
  );
  await refreshPublicCatalog();
  const first = await list();
  expect(idsOf(first)).toHaveLength(50);
  expect(first).toMatchObject({ total: 150, nextCursor: 50, sections: [{ total: 40 }, { total: 110 }] });
  expect(first.categories).toEqual([
    { id: "data", total: 50 },
    { id: "sales", total: 100 },
  ]);
  const read = [idsOf(first), await ids("cursor=50"), await ids("cursor=100")].flat();
  expect(read).toEqual(entries.map(({ id }) => id));
  expect((await list("cursor=100")).nextCursor).toBeNull();
  const preview = await list("sectionLimit=6");
  expect(preview).toMatchObject({ total: 150, nextCursor: null, sections: [{ total: 40 }, { total: 110 }] });
  expect(idsOf(preview)).toEqual([...entries.slice(0, 6), ...entries.slice(40, 46)].map(({ id }) => id));
  expect(await list("sectionLimit=6&section=sales")).toMatchObject({ total: 110, sections: [{ id: "sales" }] });
  expect(await list("category=data&limit=10")).toMatchObject({ total: 50, nextCursor: 10 });
  expect(await list("section=dev&category=data")).toMatchObject({ total: 14, sections: [{ id: "dev", total: 14 }] });
  expect(await ids("query=CONEXAO 149")).toEqual(["item_149"]);
  expect(await ids("query=link 149")).toEqual(["item_149"]);
  expect((await list("query=149&locale=en")).sections[0]).toMatchObject({
    title: "Section sales",
    items: [{ name: "Link 149" }],
  });
  expect((await list("query=149&locale=zh-CN")).sections[0]?.items[0]?.name).toBe("Link 149");
  expect((await call("/v1/catalog?limit=101", { cookie: account.cookie })).status).toBe(400);

  const agent = await searchCatalog(account.organizationId, { ...PAGE, category: "data", limit: 5 }, account.userId);
  expect(agent.data).toHaveLength(5);
});

test("installs an OpenAPI entry, marks it installed and keeps the key out of the answer", async () => {
  mockFetch(serve([openApiEntry()]));
  await refreshPublicCatalog();
  const response = await install({ id: "api", fields: { token: "s3cret-value" } });
  expect(response.status).toBe(201);
  const text = await response.text();
  expect(text).not.toContain("s3cret-value");
  expect(stored("api")?.config).toMatchObject({
    baseUrl: "https://api.example.org/v1",
    headers: { Authorization: "Bearer s3cret-value" },
  });
  expect((await list()).sections[0]?.items[0]).toMatchObject({ installed: true, sourceName: "api" });
});

test("shows the address the spec chooses and refuses the key until it is confirmed", async () => {
  let server = "https://{region}.example.net/v2";
  mockFetch(async (input) =>
    input === SPEC
      ? Response.json({ servers: [{ url: server, variables: { region: { default: "eu" } } }], paths: {} })
      : serve([openApiEntry({ baseUrl: undefined })])(input, undefined),
  );
  await refreshPublicCatalog();
  const { data } = await body<CatalogInstallView>(await call("/v1/catalog/api?locale=en", { cookie: account.cookie }));
  expect(data).toMatchObject({
    address: "https://eu.example.net/v2",
    confirmAddress: true,
    fields: [{ name: "token", label: null, secret: true }],
  });
  expect((await install({ id: "api", token: "k" })).status).toBe(400);
  expect((await install({ id: "api", token: "k", address: "https://evil.example.com" })).status).toBe(400);
  expect(stored("api")).toBeNull();
  expect((await install({ id: "api", token: "k", address: data.address })).status).toBe(201);
  expect(stored("api")?.config).toMatchObject({ baseUrl: "https://eu.example.net/v2" });

  server = "http://eu.example.net/v2";
  const plain = await call("/v1/catalog/api", { cookie: account.cookie });
  expect((await body(plain)).error?.code).toBe("CONNECTION_FAILED");
  expect((await install({ id: "api", token: "k", address: server })).status).toBeGreaterThanOrEqual(400);
});

test("an update never changes what is installed, and a new address does not take over its name", async () => {
  mockFetch(offline);
  expect((await install({ id: "linear" })).status).toBe(201);
  const before = stored("linear");
  later();
  mockFetch(serve([publicEntry({ id: "linear" })]));
  await refreshPublicCatalog();
  expect(stored("linear")).toEqual(before);
  const listed = await body<SourceView[]>(await call("/v1/sources", { cookie: account.cookie }));
  expect(listed.data[0]).toMatchObject({ name: "linear", icon: "linear", auth: "oauth" });
  expect((await list()).sections[0]?.items[0]).toMatchObject({ id: "linear", installed: false });

  const second = await body<SourceView>(await install({ id: "linear" }));
  expect(second.data).toMatchObject({ name: "linear_2", artwork: { style: "tile" } });
  expect(stored("linear")).toEqual(before);
  expect((await body<SourceView>(await install({ id: "linear" }))).data.name).toBe("linear_2");
});

test("finds an entry that only the fresh catalog has when installing", async () => {
  mockFetch(serve([publicEntry({ id: "guara-new" })]));
  const response = await install({ id: "guara-new" });
  expect((await body<SourceView>(response)).data.name).toBe("guara_new");
  expect((await install({ id: "nope" })).status).toBe(404);
});

test("agents read the same catalog and cannot install what needs a key", async () => {
  mockFetch(serve([publicEntry(), openApiEntry()]));
  const caller = { organizationId: account.organizationId, viewerId: null, apiKeyId: null } as Parameters<
    typeof installCatalog
  >[0];
  const found = await searchCatalog(account.organizationId, PAGE, account.userId);
  expect(found.data?.map(({ id }) => id)).toEqual(["acme", "api"]);
  const refused = await installCatalog({ ...caller, viewerId: account.userId }, { id: "api" });
  expect(refused.error).toMatchObject({
    code: "INVALID_INPUT",
    message: CODEMODE_MESSAGES.catalogNeedsKey(`${env.PUBLIC_URL}/connectors`),
  });
  expect(stored("api")).toBeNull();
});

test("a Google entry matches the connection its service creates", async () => {
  const gmail = { id: "mail", requires: ["google"], connection: { kind: "google", service: "gmail" } };
  mockFetch(serve([publicEntry({ ...gmail, url: "https://other.example.org" })]));
  await refreshPublicCatalog();
  expect((await install({ id: "mail" })).status).toBe(201);
  expect((await list()).sections[0]?.items[0]).toMatchObject({ installed: true, sourceName: "mail" });
  expect(catalogItems()).toHaveLength(1);
  expect(catalogMeta(hashUrl("https://unknown.example.org")).icon).toBeNull();
});

test("the default address goes through the guarded fetch and a custom one never follows a redirect", async () => {
  const redirects = async () => {
    const spy = mockFetch(serve([publicEntry()]));
    await refreshPublicCatalog();
    return spy.mock.calls.at(-1)?.[1]?.redirect;
  };
  expect(await redirects()).toBe("error");
  restores.push(withEnv("RUNELAY_CATALOG_URL", PUBLIC_CATALOG_URL));
  resetPublicCatalog();
  expect(await redirects()).toBe("manual");
});

test("only who can create connections sees the install form or installs", async () => {
  mockFetch(serve([openApiEntry()]));
  await refreshPublicCatalog();
  const { data: role } = await createRole(account, "reader", ["memories.write"]);
  const member = await joinTeam(account, "Reader", role.id);
  const form = await call("/v1/catalog/api", { cookie: member.cookie });
  const attempt = await call("/v1/catalog/install", {
    method: "POST",
    cookie: member.cookie,
    json: { id: "api", token: "k" },
  });
  expect([form.status, attempt.status]).toEqual([403, 403]);
  expect((await call("/v1/catalog/api", { cookie: account.cookie })).status).toBe(200);
});

test("another member's private connection never shows as installed, and its name is stepped over", async () => {
  mockFetch(serve([publicEntry({ id: "crm" })]));
  await refreshPublicCatalog();
  const member = await joinTeam(account, "Private Owner", "admin");
  const hidden = await call("/v1/sources", {
    method: "POST",
    cookie: member.cookie,
    json: {
      name: "crm",
      visibility: "private",
      config: { kind: "mcp", url: "https://mcp.acme.example.org/mcp", headers: {} },
    },
  });
  expect(hidden.status).toBe(201);
  const before = stored("crm");
  const mark = async (cookie: string) =>
    (await body<CatalogPageView>(await call("/v1/catalog", { cookie }))).data.sections[0]?.items[0];
  const agentMark = async (viewerId: string | null) =>
    (await searchCatalog(account.organizationId, PAGE, viewerId)).data?.[0];
  const absent = { installed: false, sourceName: null };
  expect(await mark(member.cookie)).toMatchObject({ installed: true, sourceName: "crm" });
  expect(await mark(account.cookie)).toMatchObject({ ...absent, status: null });
  expect(await agentMark(member.userId)).toMatchObject({ installed: true, sourceName: "crm" });
  expect(await agentMark(account.userId)).toMatchObject(absent);
  expect(await agentMark(null)).toMatchObject(absent);

  expect((await body<SourceView>(await install({ id: "crm" }))).data.name).toBe("crm_2");
  expect((await body<SourceView>(await install({ id: "crm", name: "crm" }))).data.name).toBe("crm_3");
  expect((await install({ id: "crm", name: "crm_2" })).status).toBe(409);
  expect(stored("crm")).toEqual(before);
  expect(await mark(account.cookie)).toMatchObject({ installed: true, sourceName: "crm_2" });
});

test("refuses the example address of a spec before any key is stored", async () => {
  let spec: Record<string, unknown> = {};
  mockFetch(async (input) =>
    input === SPEC ? Response.json(spec) : serve([openApiEntry({ baseUrl: undefined })])(input, undefined),
  );
  await refreshPublicCatalog();
  const variable = { url: "https://{dc}.api.example.net", variables: { dc: { default: "server" } } };
  const attempts: [Record<string, unknown>, string][] = [
    [
      { host: "server.api.mailchimp.com", schemes: ["https"], basePath: "/3.0" },
      "https://server.api.mailchimp.com/3.0",
    ],
    [{ servers: [variable] }, "https://server.api.example.net"],
    [{ servers: [{ url: "https://your-domain.atlassian.net" }] }, "https://your-domain.atlassian.net"],
    [{}, "https://specs.example.org"],
  ];
  for (const [document, address] of attempts) {
    spec = { paths: {}, ...document };
    const form = await call("/v1/catalog/api", { cookie: account.cookie });
    const attempt = await install({ id: "api", token: "k", address });
    for (const response of [form, attempt])
      expect((await body(response)).error).toMatchObject({
        code: "CONNECTION_FAILED",
        message: expect.stringContaining(
          "servers" in document || "host" in document ? "endereço de exemplo" : "não declara o endereço",
        ),
      });
  }
  expect(stored("api")).toBeNull();
});
