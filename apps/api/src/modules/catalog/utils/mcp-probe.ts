import type { CatalogAuth } from "@runelay/shared";

export interface ProbeTool {
  name: string;
  description: string | null;
}

export type ProbeResult =
  | { ok: true; auth: CatalogAuth; server: { name: string; version: string | null } | null; tools: ProbeTool[] }
  | { ok: false; reason: string };

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export const PROBE_TIMEOUT_MS = 8000;

const PROTOCOL_VERSION = "2025-06-18";

const OAUTH_METADATA_PATHS = ["/.well-known/oauth-protected-resource", "/.well-known/oauth-authorization-server"];

const probeFailure = (reason: string) => Object.assign(new Error(reason), { name: "ProbeFailure" });

const rpc = (id: number | null, method: string, params?: Record<string, unknown>) =>
  JSON.stringify({ jsonrpc: "2.0", ...(id === null ? {} : { id }), method, ...(params ? { params } : {}) });

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

const parseMessages = (text: string, contentType: string): unknown[] => {
  const payloads = contentType.includes("text/event-stream")
    ? text
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim())
    : [text];
  return payloads.flatMap((payload) => {
    try {
      const value: unknown = JSON.parse(payload);
      return Array.isArray(value) ? value : [value];
    } catch {
      return [];
    }
  });
};

const servesOAuthMetadata = async (url: URL, fetcher: Fetch) => {
  for (const path of OAUTH_METADATA_PATHS) {
    const response = await fetcher(new URL(path, url.origin).toString(), {
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    }).catch(() => null);
    if (response?.ok) return true;
  }
  return false;
};

const authFromDenial = async (response: Response, url: URL, fetcher: Fetch): Promise<CatalogAuth> => {
  const challenge = response.headers.get("www-authenticate") ?? "";
  if (/resource_metadata/i.test(challenge) || (await servesOAuthMetadata(url, fetcher))) return "oauth";
  return "api_key";
};

const describeFailure = (error: unknown) => {
  if (error instanceof Error && error.name === "ProbeFailure") return error.message;
  const name = error instanceof Error ? error.name : "";
  if (name === "TimeoutError" || name === "AbortError")
    return `The server did not answer within ${PROBE_TIMEOUT_MS / 1000} seconds`;
  return `Could not reach the server (${error instanceof Error ? error.message : String(error)})`;
};

export const probeMcpServer = async (target: string, fetcher: Fetch = fetch): Promise<ProbeResult> => {
  if (!URL.canParse(target)) return { ok: false, reason: "The URL is not valid" };
  const url = new URL(target);
  let sessionId: string | null = null;
  const post = async (body: string) => {
    const response = await fetcher(url.toString(), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        "mcp-protocol-version": PROTOCOL_VERSION,
        ...(sessionId ? { "mcp-session-id": sessionId } : {}),
      },
      body,
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    sessionId = response.headers.get("mcp-session-id") ?? sessionId;
    return response;
  };
  const request = async (id: number, method: string, params: Record<string, unknown>) => {
    const response = await post(rpc(id, method, params));
    if (response.status === 401 || response.status === 403) return { denied: response, result: null };
    if (!response.ok) throw probeFailure(`The server answered HTTP ${response.status} to ${method}`);
    const contentType = response.headers.get("content-type") ?? "";
    const message = parseMessages(await response.text(), contentType).find(
      (candidate) => isObject(candidate) && candidate.id === id,
    );
    if (!isObject(message) || !isObject(message.result))
      throw probeFailure(`The server did not answer ${method} like an MCP server`);
    return { denied: null, result: message.result };
  };
  try {
    const initialized = await request(1, "initialize", {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: "runelay-catalog", version: "1.0.0" },
    });
    if (initialized.denied)
      return { ok: true, auth: await authFromDenial(initialized.denied, url, fetcher), server: null, tools: [] };
    const info = isObject(initialized.result.serverInfo) ? initialized.result.serverInfo : null;
    const server = info
      ? { name: String(info.name ?? ""), version: typeof info.version === "string" ? info.version : null }
      : null;
    await post(rpc(null, "notifications/initialized")).catch(() => null);
    const listed = await request(2, "tools/list", {});
    if (listed.denied) return { ok: true, auth: await authFromDenial(listed.denied, url, fetcher), server, tools: [] };
    const tools = (Array.isArray(listed.result.tools) ? listed.result.tools : []).filter(isObject).map((tool) => ({
      name: String(tool.name ?? ""),
      description: typeof tool.description === "string" ? tool.description : null,
    }));
    return { ok: true, auth: "none", server, tools: tools.filter((tool) => tool.name) };
  } catch (error) {
    return { ok: false, reason: describeFailure(error) };
  }
};
