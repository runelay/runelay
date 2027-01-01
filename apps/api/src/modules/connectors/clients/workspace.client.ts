import { attempt, fail, type McpRemoteConfig, ok, type Result, workspaceAt } from "@runelay/shared";
import { CLIENT_INFO } from "@/modules/connectors/constants/connector.constants";
import type { Connection, Tool, ToolArgs, ToolCallContext } from "@/modules/connectors/types/connector.types";
import { getGoogleAccessToken } from "@/modules/google/services/google-auth.service";
import { googleFetch } from "@/modules/google/utils/google-fetch";
import {
  askConsent,
  type Continuation,
  type ServiceCall,
  takeConsent,
} from "@/modules/policies/services/service-consent";
import { FETCH_HEADERS_TIMEOUT_MS, MAX_RESPONSE_BYTES } from "@/modules/sources/constants/network.constants";
import { findSource, isSourceHidden } from "@/modules/sources/repositories/source.repository";
import type { SourceKey } from "@/modules/sources/types/source.types";
import { isRecord } from "@/modules/sources/utils/openapi-document";
import { readChunksLimited, readTextLimited } from "@/modules/sources/utils/read-limited";

const version = "2026-07-28";
const meta = {
  "io.modelcontextprotocol/protocolVersion": version,
  "io.modelcontextprotocol/clientInfo": CLIENT_INFO,
  "io.modelcontextprotocol/clientCapabilities": { elicitation: { form: {} } },
};
const badReply = () => fail("TOOL_FAILED", "O Google Workspace não retornou uma resposta MCP válida.");
const eventData = (event: string) => {
  const data = event
    .split(/\r?\n/)
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trimStart())
    .join("\n");
  return data ? (JSON.parse(data) as unknown) : null;
};
const readMessage = async (response: Response, id: string): Promise<unknown> => {
  if (response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "text/event-stream")
    return JSON.parse(await readTextLimited(response, MAX_RESPONSE_BYTES)) as unknown;
  const decoder = new TextDecoder();
  let buffer = "";
  for await (const chunk of readChunksLimited(response, MAX_RESPONSE_BYTES)) {
    const events = (buffer + decoder.decode(chunk, { stream: true })).split(/\r?\n\r?\n/);
    buffer = events.pop() ?? "";
    for (const event of events) {
      const message = eventData(event);
      if (isRecord(message) && message.id === id) return message;
    }
  }
  return eventData(buffer + decoder.decode());
};
const rpc = async (
  config: McpRemoteConfig,
  token: string,
  method: "tools/list" | "tools/call",
  params: ToolArgs,
): Promise<Result<ToolArgs>> => {
  const id = crypto.randomUUID();
  const reply = await attempt(async () => {
    const headers = new Headers(config.headers);
    headers.delete("host");
    headers.set("authorization", "Bearer " + token);
    headers.set("accept", "application/json, text/event-stream");
    headers.set("content-type", "application/json");
    headers.set("mcp-protocol-version", version);
    const response = await googleFetch(config.url, {
      method: "POST",
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(FETCH_HEADERS_TIMEOUT_MS),
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params: { ...params, _meta: meta } }),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return { status: response.status, message: null };
    }
    return { status: response.status, message: await readMessage(response, id) };
  }, "TOOL_FAILED");
  if (reply.error) return badReply();
  const { status, message } = reply.data;
  if (status === 401) return fail("NEEDS_AUTH");
  if (status === 403) return fail("FORBIDDEN");
  if (
    !isRecord(message) ||
    message.jsonrpc !== "2.0" ||
    message.id !== id ||
    message.error ||
    !isRecord(message.result)
  )
    return badReply();
  return ok(message.result);
};

const ask = (call: ServiceCall, reply: ToolArgs, prior: Continuation | null) => {
  const { inputRequests, requestState } = reply;
  if (
    !isRecord(inputRequests) ||
    typeof requestState !== "string" ||
    !requestState.trim() ||
    requestState.length > 65536
  )
    return badReply();
  const entries = Object.entries(inputRequests);
  const [id, request] = entries[0] ?? [];
  if (
    entries.length !== 1 ||
    !id ||
    id.length > 256 ||
    !isRecord(request) ||
    request.method !== "elicitation/create" ||
    !isRecord(request.params)
  )
    return badReply();
  const { mode, requestedSchema: schema, message } = request.params;
  if (mode !== "form" || !isRecord(schema) || schema.type !== "object" || !isRecord(schema.properties))
    return badReply();
  const fields = Object.keys(schema.properties);
  const field = fields[0];
  if (
    fields.length !== 1 ||
    !field ||
    field.length > 256 ||
    !Array.isArray(schema.required) ||
    schema.required.length !== 1 ||
    schema.required[0] !== field
  )
    return badReply();
  const choice = schema.properties[field];
  if (
    !isRecord(choice) ||
    choice.type !== "string" ||
    !Array.isArray(choice.enum) ||
    !choice.enum.includes("ALLOW_ONCE")
  )
    return badReply();
  const question = [
    ...new Set([choice.title, message].filter((s): s is string => typeof s === "string" && s.trim().length > 0)),
  ].join("\n\n");
  if (!question || question.length > 16000 || question.includes(requestState)) return badReply();
  const inputResponses = {
    ...prior?.inputResponses,
    [id]: { action: "accept" as const, content: { [field]: "ALLOW_ONCE" as const } },
  };
  if (Object.keys(inputResponses).length > 8) return badReply();
  return askConsent(call, question, { requestState, inputResponses });
};
const answer = (result: ToolArgs): Result<unknown> => {
  if (result.isError) return fail("TOOL_FAILED", "O Google Workspace recusou a operação.");
  if (result.structuredContent !== undefined) return ok(result.structuredContent);
  if (!Array.isArray(result.content)) return badReply();
  const first: unknown = result.content[0];
  if (result.content.length !== 1 || !isRecord(first) || first.type !== "text" || typeof first.text !== "string")
    return ok(result.content);
  try {
    return ok(JSON.parse(first.text) as unknown);
  } catch {
    return ok(first.text);
  }
};

export const openWorkspace = async (
  key: SourceKey,
  config: McpRemoteConfig,
  grant?: string,
): Promise<Result<Connection>> => {
  if (!grant || !workspaceAt(config.url)) return fail("NEEDS_AUTH");
  const current = () => {
    const source = findSource(key).data;
    return (
      source?.enabled &&
      source.oauth.workspaceGrant === grant &&
      source.config.kind === "mcp" &&
      source.config.url === config.url
    );
  };
  const token = await getGoogleAccessToken(key);
  if (token.error) return token;
  if (!current()) return fail("NEEDS_AUTH");
  const invoke = async (tool: string, args: ToolArgs, context?: ToolCallContext) => {
    if (!context?.viewerId || context.apiKeyId === undefined) return fail("FORBIDDEN");
    const access = await getGoogleAccessToken(key);
    if (access.error) return access;
    if (!current()) return fail("NEEDS_AUTH");
    const hidden = isSourceHidden(key, context.viewerId);
    if (hidden.error || hidden.data) return fail("SOURCE_NOT_FOUND");
    const call = {
      organizationId: key.organizationId,
      viewerId: context.viewerId,
      apiKeyId: context.apiKeyId,
      source: key.name,
      tool,
      args,
      url: config.url,
      grant,
    };
    const prior = takeConsent(call);
    if (prior.error) return prior;
    const response = await rpc(config, access.data, "tools/call", { name: tool, arguments: args, ...prior.data });
    if (response.error) return response;
    if (!current()) return fail("NEEDS_AUTH");
    const result = response.data;
    if (result.resultType === "input_required") return ask(call, result, prior.data);
    if (
      result.inputRequests !== undefined ||
      result.requestState !== undefined ||
      (result.resultType !== undefined && result.resultType !== "complete")
    )
      return badReply();
    return answer(result);
  };
  const tools: Tool[] = [];
  const cursors = new Set<string>();
  let cursor: string | undefined;
  do {
    const response = await rpc(config, token.data, "tools/list", cursor ? { cursor } : {});
    if (response.error) return response;
    if (!current()) return fail("NEEDS_AUTH");
    if (!Array.isArray(response.data.tools)) return badReply();
    for (const method of response.data.tools) {
      if (!isRecord(method) || typeof method.name !== "string" || !method.name || !isRecord(method.inputSchema))
        return badReply();
      const name = method.name;
      tools.push({
        source: key.name,
        name,
        description: typeof method.description === "string" ? method.description : "",
        inputSchema: method.inputSchema,
        readOnly: isRecord(method.annotations) && method.annotations.readOnlyHint === true,
        bypassCache: true,
        call: (args, context) => invoke(name, args, context),
      });
    }
    const next = response.data.nextCursor;
    cursor = typeof next === "string" ? next : undefined;
    if (cursor) {
      if (cursors.has(cursor) || cursors.size >= 100) return badReply();
      cursors.add(cursor);
    }
  } while (cursor);
  return ok({ tools, close: async () => {} });
};
