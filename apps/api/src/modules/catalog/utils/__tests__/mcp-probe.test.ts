import { describe, expect, test } from "bun:test";
import { PROBE_TIMEOUT_MS, probeMcpServer } from "@/modules/catalog/utils/mcp-probe";

type Handler = (url: string, init: RequestInit | undefined) => Response | Promise<Response>;

const URL_UNDER_TEST = "https://mcp.acme.example.org/mcp";

const recorder = (handler: Handler) => {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  const fetcher = async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return handler(url, init);
  };
  return { calls, fetcher };
};

const method = (init: RequestInit | undefined) =>
  init?.body ? (JSON.parse(String(init.body)) as { method: string }).method : "GET";

const json = (body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { headers: { "content-type": "application/json", ...headers } });

const sse = (...messages: unknown[]) =>
  new Response(
    [
      ": comment",
      "event: message",
      ...messages.map((message) => `data: ${JSON.stringify(message)}`),
      "data: not-json",
    ].join("\n"),
    { headers: { "content-type": "text/event-stream" } },
  );

const mcpServer =
  (tools: unknown, overrides: Partial<Record<string, () => Response>> = {}): Handler =>
  (_url, init) => {
    const name = method(init);
    const custom = overrides[name];
    if (custom) return custom();
    if (name === "initialize")
      return json(
        { jsonrpc: "2.0", id: 1, result: { serverInfo: { name: "Acme", version: "1.2.0" } } },
        { "mcp-session-id": "session-1" },
      );
    if (name === "notifications/initialized") return new Response(null, { status: 202 });
    return sse({ jsonrpc: "2.0", method: "notifications/message" }, [{ jsonrpc: "2.0", id: 2, result: { tools } }]);
  };

describe("probeMcpServer", () => {
  test("lists the tools of a server without login and follows the session id", async () => {
    const { calls, fetcher } = recorder(
      mcpServer([
        { name: "list_contacts", description: "Lists contacts" },
        { name: "create_deal" },
        { title: "nameless" },
        7,
      ]),
    );
    const result = await probeMcpServer(URL_UNDER_TEST, fetcher);
    expect(result).toEqual({
      ok: true,
      auth: "none",
      server: { name: "Acme", version: "1.2.0" },
      tools: [
        { name: "list_contacts", description: "Lists contacts" },
        { name: "create_deal", description: null },
      ],
    });
    expect(calls.map((call) => method(call.init))).toEqual(["initialize", "notifications/initialized", "tools/list"]);
    const headers = calls[2]?.init?.headers as Record<string, string>;
    expect(headers["mcp-session-id"]).toBe("session-1");
    expect(headers.accept).toBe("application/json, text/event-stream");
    expect(JSON.parse(String(calls[0]?.init?.body)).params.protocolVersion).toBe("2025-06-18");
    expect(JSON.parse(String(calls[1]?.init?.body))).not.toHaveProperty("id");
  });

  test("tolerates missing server info, a missing tools list and a failing notification", async () => {
    const { fetcher } = recorder(
      mcpServer(undefined, {
        initialize: () => json({ jsonrpc: "2.0", id: 1, result: { serverInfo: { name: "Bare" } } }),
        "notifications/initialized": () => {
          throw new Error("closed");
        },
      }),
    );
    expect(await probeMcpServer(URL_UNDER_TEST, fetcher)).toEqual({
      ok: true,
      auth: "none",
      server: { name: "Bare", version: null },
      tools: [],
    });
    const noInfo = recorder(
      mcpServer([], { initialize: () => json({ jsonrpc: "2.0", id: 1, result: { capabilities: {} } }) }),
    );
    const result = await probeMcpServer(URL_UNDER_TEST, noInfo.fetcher);
    expect(result).toMatchObject({ ok: true, server: null });
  });

  test("detects OAuth from the WWW-Authenticate challenge", async () => {
    const { calls, fetcher } = recorder(
      () =>
        new Response("unauthorized", {
          status: 401,
          headers: { "www-authenticate": 'Bearer resource_metadata="https://mcp.acme.example.org/.well-known/x"' },
        }),
    );
    expect(await probeMcpServer(URL_UNDER_TEST, fetcher)).toEqual({ ok: true, auth: "oauth", server: null, tools: [] });
    expect(calls).toHaveLength(1);
  });

  test("detects OAuth from the well-known metadata of the host", async () => {
    const { calls, fetcher } = recorder((url) => {
      if (url.endsWith("/oauth-protected-resource")) throw new Error("offline");
      if (url.endsWith("/oauth-authorization-server")) return json({ issuer: "https://acme.example.org" });
      return new Response("forbidden", { status: 403 });
    });
    expect(await probeMcpServer(URL_UNDER_TEST, fetcher)).toMatchObject({ ok: true, auth: "oauth" });
    expect(calls.slice(1).map((call) => call.url)).toEqual([
      "https://mcp.acme.example.org/.well-known/oauth-protected-resource",
      "https://mcp.acme.example.org/.well-known/oauth-authorization-server",
    ]);
  });

  test("falls back to api_key when the denial has no OAuth hints", async () => {
    const { fetcher } = recorder((url) => new Response("no", { status: url.includes("well-known") ? 404 : 401 }));
    expect(await probeMcpServer(URL_UNDER_TEST, fetcher)).toEqual({
      ok: true,
      auth: "api_key",
      server: null,
      tools: [],
    });
  });

  test("detects a login required only by tools/list and keeps the server info", async () => {
    const { fetcher } = recorder(
      mcpServer([], {
        "tools/list": () => new Response("no", { status: 401, headers: { "www-authenticate": "Bearer" } }),
        GET: () => new Response("missing", { status: 404 }),
      }),
    );
    expect(await probeMcpServer(URL_UNDER_TEST, fetcher)).toEqual({
      ok: true,
      auth: "api_key",
      server: { name: "Acme", version: "1.2.0" },
      tools: [],
    });
  });

  test.each([
    ["an HTTP error", () => new Response("nope", { status: 405 }), "The server answered HTTP 405 to initialize"],
    [
      "a non MCP body",
      () => new Response("<html>", { status: 200 }),
      "The server did not answer initialize like an MCP server",
    ],
    [
      "a JSON-RPC error",
      () => json({ jsonrpc: "2.0", id: 1, error: { code: -32601, message: "nope" } }),
      "The server did not answer initialize like an MCP server",
    ],
    [
      "a timeout",
      () => {
        throw new DOMException("timed out", "TimeoutError");
      },
      `The server did not answer within ${PROBE_TIMEOUT_MS / 1000} seconds`,
    ],
    [
      "an abort",
      () => {
        throw new DOMException("aborted", "AbortError");
      },
      `The server did not answer within ${PROBE_TIMEOUT_MS / 1000} seconds`,
    ],
    [
      "a DNS failure",
      () => {
        throw new TypeError("getaddrinfo ENOTFOUND");
      },
      "Could not reach the server (getaddrinfo ENOTFOUND)",
    ],
    [
      "a thrown string",
      () => {
        throw "boom";
      },
      "Could not reach the server (boom)",
    ],
  ])("reports %s as a readable reason", async (_label, handler, reason) => {
    const { fetcher } = recorder(handler);
    expect(await probeMcpServer(URL_UNDER_TEST, fetcher)).toEqual({ ok: false, reason });
  });

  test("rejects an invalid URL without calling the network", async () => {
    const { calls, fetcher } = recorder(() => json({}));
    expect(await probeMcpServer("not a url", fetcher)).toEqual({ ok: false, reason: "The URL is not valid" });
    expect(calls).toEqual([]);
    expect(await probeMcpServer("not a url")).toEqual({ ok: false, reason: "The URL is not valid" });
  });
});
