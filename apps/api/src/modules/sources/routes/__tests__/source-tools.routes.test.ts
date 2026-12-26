import { afterAll, beforeAll, expect, test } from "bun:test";
import type { SourceToolsView, SourceView } from "@runelay/shared";
import { db } from "@/db/connection";
import { OPENAPI_MESSAGES } from "@/modules/sources/constants/openapi.constants";
import { createAccount } from "../../../../../test/account-helpers";
import { openApiSpec, startOpenApiUpstream } from "../../../../../test/gateway-helpers";
import { body, call, type TestAccount } from "../../../../../test/helpers";
import { closedUrl, withEnv } from "../../../../../test/sources-helpers";

const upstream = startOpenApiUpstream();
let account: TestAccount;
let restore: () => void;

const tools = async (search = "", name = "shop") => {
  const response = await call(`/v1/sources/${name}/tools${search}`, { cookie: account.cookie });
  return { status: response.status, ...(await body<SourceToolsView>(response)) };
};

beforeAll(async () => {
  restore = withEnv("RUNELAY_ALLOW_PRIVATE_URLS", true);
  account = await createAccount("Tools Owner");
  await call("/v1/sources", {
    method: "POST",
    cookie: account.cookie,
    json: {
      name: "shop",
      config: { kind: "openapi", spec: JSON.stringify(openApiSpec()), baseUrl: upstream.url("") },
    },
  });
});

const ORDERS_SPEC = {
  openapi: "3.0.3",
  info: { title: "Oficina de pedidos", version: "1.0.0" },
  paths: {
    "/orders": { get: { operationId: "get_order" } },
    "/shipments": { post: { operationId: "ship_order" } },
    "/invoices": { get: { operationId: "get_invoice" } },
  },
};
const SPEC_FILES: Record<string, unknown> = {
  "/openapi.json": ORDERS_SPEC,
  "/empty.json": { openapi: "3.0.3", info: { title: "Sem operações", version: "1.0.0" }, paths: {} },
};
const orders = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  fetch: (request) => {
    const file = SPEC_FILES[new URL(request.url).pathname];
    return file ? Response.json(file) : Response.json({ message: "Endpoint inexistente" }, { status: 404 });
  },
});
const ordersUrl = (path: string) => `http://127.0.0.1:${orders.port}${path}`;

const saveSource = async (method: "POST" | "PATCH", path: string, json: Record<string, unknown>) => {
  const response = await call(`/v1/sources${path}`, { method, cookie: account.cookie, json });
  return (await body<SourceView>(response)).data;
};

afterAll(() => {
  restore();
  upstream.server.stop(true);
  orders.stop(true);
});

test("pages through every tool with its access counts", async () => {
  const first = await tools("?limit=2");
  expect(first.data.items).toHaveLength(2);
  expect(first.data.nextCursor).toBe(2);
  expect(first.data.counts.read + first.data.counts.write).toBe(first.data.counts.all);
  const second = await tools("?limit=2&cursor=2");
  expect(second.data.items).toHaveLength(2);
  expect(new Set([...first.data.items, ...second.data.items].map(({ name }) => name)).size).toBe(4);
});

test("filters by access and query on the server", async () => {
  const write = await tools("?access=write");
  expect(write.data.total).toBe(write.data.counts.write);
  expect(write.data.items.map(({ name }) => name).sort()).toEqual(["create_item", "put__items"]);
  expect(write.data.items.every(({ readOnly }) => !readOnly)).toBe(true);
  const { data } = await tools("?query=getItem&access=read");
  expect(data.items[0]).toMatchObject({ name: "getItem", readOnly: true });
  expect(data.items[0]?.params.find(({ name }) => name === "id")).toEqual({
    name: "id",
    type: "string",
    description: null,
    required: true,
  });
  expect((await tools("?query=zzzzzz")).data).toMatchObject({ items: [], total: 0, nextCursor: null });
});

test("lists nothing while the connection waits for a login", async () => {
  db.run("UPDATE sources SET status = 'needs_auth' WHERE organization_id = ? AND name = 'shop'", [
    account.organizationId,
  ]);
  expect((await tools()).data.counts).toEqual({ all: 0, read: 0, write: 0 });
});

test("reports missing sources and failed connections", async () => {
  expect((await tools("", "missing")).status).toBe(404);
  await call("/v1/sources", {
    method: "POST",
    cookie: account.cookie,
    json: { name: "down", config: { kind: "mcp", url: closedUrl() } },
  });
  expect((await tools("", "down")).error).not.toBeNull();
});

test("a spec address that answers 404 is a failed connection, not a connected one without tools", async () => {
  const config = { kind: "openapi", spec: ordersUrl("/"), baseUrl: ordersUrl("") };
  const created = await saveSource("POST", "", { name: "oficina", config });
  expect(created).toMatchObject({ status: "error", error: OPENAPI_MESSAGES.status(404), toolCount: 0 });
  const failed = await tools("", "oficina");
  expect(failed.error).toMatchObject({ code: "CONNECTION_FAILED", message: OPENAPI_MESSAGES.status(404) });
  const fixed = await saveSource("PATCH", "/oficina", { config: { ...config, spec: ordersUrl("/openapi.json") } });
  expect(fixed).toMatchObject({ status: "ok", error: null, toolCount: 3 });
  expect((await tools("", "oficina")).data.counts).toEqual({ all: 3, read: 2, write: 1 });
});

test("an empty filter and a valid spec without operations are told apart by the tool count", async () => {
  const filtered = await tools("?query=zzzzzz", "oficina");
  expect(filtered.data).toMatchObject({ items: [], total: 0, counts: { all: 0, read: 0, write: 0 } });
  const stillThere = await call("/v1/sources/oficina", { cookie: account.cookie });
  expect((await body<SourceView>(stillThere)).data.toolCount).toBe(3);
  const config = { kind: "openapi", spec: ordersUrl("/empty.json"), baseUrl: ordersUrl("") };
  const empty = await saveSource("POST", "", { name: "vazia", config });
  expect(empty).toMatchObject({ status: "ok", error: null, toolCount: 0 });
  const listed = await tools("", "vazia");
  expect(listed.error).toBeNull();
  expect(listed.data).toMatchObject({ items: [], total: 0, counts: { all: 0, read: 0, write: 0 } });
});
