import { isDeepStrictEqual } from "node:util";
import { fail, ok, type Result } from "@runelay/shared";
import { instanceAdminBelongsTo } from "@/modules/auth/repositories/membership.repository";
import { connectMcpRemote, connectStdio } from "@/modules/connectors/clients/mcp.client";
import { connectOpenApi } from "@/modules/connectors/clients/openapi.client";
import {
  RECONNECT_COOLDOWN_MS,
  SEARCH_CONNECT_WAIT_MS,
  STALE_TOOLS_PATTERN,
} from "@/modules/connectors/constants/connector.constants";
import type { Connection, Tool, ToolArgs, ToolCallContext } from "@/modules/connectors/types/connector.types";
import { connectGoogle } from "@/modules/google/clients/google.client";
import { STDIO_FORBIDDEN_MESSAGE } from "@/modules/sources/constants/source-policy.constants";
import {
  findSource,
  isSourceHidden,
  listEnabledSources,
  updateStatus,
} from "@/modules/sources/repositories/source.repository";
import type { Source, SourceKey } from "@/modules/sources/types/source.types";
import { connectionSecrets } from "@/modules/sources/utils/connection-secrets";
import { clearToolCache } from "@/modules/tool-cache/services/tool-cache.service";
import { redactValues } from "@/shared/utils/redact-values";

interface WatchedConnection extends Connection {
  // Calls a tool on this session only, so a server that always reports stale tools cannot loop.
  send: (name: string, args: ToolArgs, context?: ToolCallContext) => Promise<Result<unknown>>;
  retire: () => void;
}

const live = new Map<string, WatchedConnection>();
const opening = new Map<string, { startedAt: number; result: Promise<Result<Connection>> }>();
const failures = new Map<string, { until: number; result: Result<Connection> }>();

const liveKey = ({ organizationId, name }: SourceKey) => `${organizationId}/${name}`;

// Counts reconnections asked from outside, which may point the same name at another server or account.
const configurations = new Map<string, number>();
const configurationOf = (key: SourceKey) => configurations.get(liveKey(key)) ?? 0;
const reconfigure = (key: SourceKey) => configurations.set(liveKey(key), configurationOf(key) + 1);

// Counts sessions replaced because of stale tools, for whoever keeps a list of tools.
const revisions = new Map<string, number>();
export const toolsRevision = (key: SourceKey) => revisions.get(liveKey(key)) ?? 0;

const open = async (source: Source): Promise<Result<Connection>> => {
  if (source.config.kind === "openapi") return connectOpenApi(source, source.config);
  if (source.config.kind === "stdio") {
    return instanceAdminBelongsTo(source.organizationId)
      ? connectStdio(source, source.config)
      : fail("FORBIDDEN", STDIO_FORBIDDEN_MESSAGE);
  }
  if (source.config.kind === "google") return connectGoogle(source, source.config);
  return connectMcpRemote(source, source.config);
};

const disabledSource = (name: string) => fail("TOOL_NOT_FOUND", `A conexão "${name}" está desativada.`);

const withoutSecrets = <T>(key: SourceKey, used: Source, result: Result<T>): Result<T> => {
  if (!result.error) return result;
  const current = findSource(key);
  const secrets = [...connectionSecrets(used), ...(current.error ? [] : connectionSecrets(current.data))];
  return { data: null, error: redactValues(result.error, secrets) };
};

const toolUnavailable = (name: string) =>
  fail("TOOL_NOT_FOUND", `O servidor atualizou as ferramentas e "${name}" não existe mais. Use search_tools.`);

const reconfigured = (name: string) =>
  fail("TOOL_FAILED", `A conexão "${name}" foi reconfigurada e a chamada não foi feita. Chame de novo.`);

// Finds the session that replaced a stale one. The agent wrote its arguments for the old definition,
// so a changed tool is not called on its behalf.
const successorOf = async (key: SourceKey, old: Tool, configuration: number): Promise<Result<WatchedConnection>> => {
  if (configurationOf(key) !== configuration) return reconfigured(key.name);
  if (!live.has(liveKey(key))) {
    const connected = await connectOnDemand(key);
    if (connected.error) return connected;
  }
  const connection = live.get(liveKey(key));
  if (!connection || configurationOf(key) !== configuration) return reconfigured(key.name);
  const tool = connection.tools.find((candidate) => candidate.name === old.name);
  if (!tool) return toolUnavailable(old.name);
  if (!isDeepStrictEqual(tool.inputSchema, old.inputSchema) || tool.readOnly !== old.readOnly) {
    return fail(
      "TOOL_FAILED",
      `O servidor atualizou a ferramenta "${old.name}" e a chamada não foi feita. Confira codemode.describe e chame de novo.`,
    );
  }
  return ok(connection);
};

// A token can expire after connecting; without this the dashboard keeps showing "ok" until someone reconnects by hand.
// Tool definitions can change too, and only a new session clears that.
const watch = (key: SourceKey, source: Source, connection: Connection): WatchedConnection => {
  const inFlight = new Set<Promise<unknown>>();
  const configuration = configurationOf(key);
  const mcp = source.config.kind === "mcp" || source.config.kind === "stdio";
  let retired = false;
  const retire = () => {
    if (retired) return;
    retired = true;
    revisions.set(liveKey(key), toolsRevision(key) + 1);
    if (live.get(liveKey(key)) === watched) {
      live.delete(liveKey(key));
      clearToolCache(key);
    }
    // Closing right away would abort parallel calls that are still waiting for their answer.
    void Promise.allSettled([...inFlight])
      .then(() => connection.close())
      .catch(() => {});
  };
  const send: WatchedConnection["send"] = async (name, args, context) => {
    const tool = connection.tools.find((candidate) => candidate.name === name);
    if (!tool) return toolUnavailable(name);
    const request = tool.call(args, context);
    inFlight.add(request);
    try {
      const result = withoutSecrets(key, source, await request);
      if (result.error?.code === "NEEDS_AUTH" && live.get(liveKey(key)) === watched) {
        updateStatus(key, { status: "needs_auth", error: result.error.message });
        await disconnectSource(key);
      }
      return result;
    } finally {
      inFlight.delete(request);
    }
  };
  const watched: WatchedConnection = {
    ...connection,
    send,
    retire,
    tools: connection.tools.map((tool) => ({
      ...tool,
      call: async (args, context) => {
        // Code that is still running can hold tools of a session that was already replaced.
        const current = retired ? await successorOf(key, tool, configuration) : ok(watched);
        if (current.error) return current;
        const result = await current.data.send(tool.name, args, context);
        if (!mcp || !result.error || !STALE_TOOLS_PATTERN.test(result.error.message)) return result;
        current.data.retire();
        const next = await successorOf(key, tool, configuration);
        return next.error ? next : next.data.send(tool.name, args, context);
      },
    })),
  };
  return watched;
};

const closeSource = async (key: SourceKey): Promise<void> => {
  const connection = live.get(liveKey(key));
  live.delete(liveKey(key));
  failures.delete(liveKey(key));
  clearToolCache(key);
  await connection?.close().catch(() => {});
};

export const openToolNames = (key: SourceKey) => live.get(liveKey(key))?.tools.map(({ name }) => name) ?? null;

export const disconnectSource = (key: SourceKey): Promise<void> => {
  reconfigure(key);
  return closeSource(key);
};

const openSource = async (key: SourceKey): Promise<Result<Connection>> => {
  await closeSource(key);
  const source = findSource(key);
  if (source.error) return source;
  if (!source.data.enabled) return disabledSource(key.name);
  const connection = withoutSecrets(key, source.data, await open(source.data));
  if (connection.error) {
    failures.set(liveKey(key), { until: Date.now() + RECONNECT_COOLDOWN_MS, result: connection });
    updateStatus(key, {
      status: connection.error.code === "NEEDS_AUTH" ? "needs_auth" : "error",
      error: connection.error.message,
    });
    return connection;
  }
  const watched = watch(key, source.data, connection.data);
  live.set(liveKey(key), watched);
  updateStatus(key, { status: "ok", error: null, toolCount: watched.tools.length });
  return ok(watched);
};

export const connectSource = (key: SourceKey): Promise<Result<Connection>> => {
  reconfigure(key);
  return openSource(key);
};

const connectOnDemand = (key: SourceKey): Promise<Result<Connection>> => {
  const id = liveKey(key);
  const failure = failures.get(id);
  if (failure && failure.until > Date.now()) return Promise.resolve(failure.result);
  const pending = opening.get(id) ?? {
    startedAt: performance.now(),
    result: openSource(key).finally(() => opening.delete(id)),
  };
  opening.set(id, pending);
  return pending.result;
};

export const withinSearchWait = async <T>(key: SourceKey, result: Promise<Result<T>>): Promise<Result<T>> => {
  const pending = opening.get(liveKey(key));
  if (!pending) return result;
  const expired = Promise.withResolvers<Result<T>>();
  const timer = setTimeout(
    () => expired.resolve(fail("CONNECTION_FAILED")),
    Math.max(0, pending.startedAt + SEARCH_CONNECT_WAIT_MS - performance.now()),
  );
  try {
    return await Promise.race([result, expired.promise]);
  } finally {
    clearTimeout(timer);
  }
};

export const listLiveTools = async (
  organizationId: string,
  viewerId: string | null = null,
): Promise<Result<Tool[]>> => {
  const sources = listEnabledSources(organizationId, viewerId);
  if (sources.error) return sources;
  const connections = await Promise.all(
    sources.data
      .filter((source) => !live.has(liveKey(source)) && source.status !== "needs_auth")
      .map((source) => withinSearchWait(source, connectOnDemand(source))),
  );
  const unreadable = connections.find(({ error }) => error?.code === "STORAGE_FAILED");
  if (unreadable?.error) return unreadable;
  return ok(sources.data.flatMap((source) => live.get(liveKey(source))?.tools ?? []));
};

export const listSourceTools = async (key: SourceKey): Promise<Result<Tool[]>> => {
  const source = findSource(key);
  if (source.error) return source;
  if (!source.data.enabled) return disabledSource(key.name);
  const current = live.get(liveKey(key));
  if (current) return ok(current.tools);
  const connected = await connectOnDemand(key);
  return connected.error ? connected : ok(connected.data.tools);
};

export const findTool = async (
  organizationId: string,
  fullName: string,
  viewerId: string | null = null,
): Promise<Result<Tool>> => {
  const separator = fullName.indexOf(".");
  if (separator < 1) return fail("TOOL_NOT_FOUND", `Use o nome completo fonte.tool (recebi "${fullName}").`);
  const key = { organizationId, name: fullName.slice(0, separator) };
  const hidden = isSourceHidden(key, viewerId);
  if (hidden.error) return hidden;
  if (hidden.data) return fail("TOOL_NOT_FOUND", `Tool "${fullName}" não encontrada. Use search_tools.`);
  const tools = await listSourceTools(key);
  if (tools.error) return tools;
  const toolName = fullName.slice(separator + 1);
  const tool = tools.data.find((candidate) => candidate.name === toolName);
  return tool ? ok(tool) : fail("TOOL_NOT_FOUND", `Tool "${fullName}" não encontrada. Use search_tools.`);
};
