import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { attempt, attemptSync, type ErrorCode, errorMessage, fail, ok, type Result } from "@runelay/shared";
import type { ToolArgs } from "@/modules/connectors/types/connector.types";
import {
  SANDBOX_KILL_GRACE_MS,
  SANDBOX_MESSAGES,
  SANDBOX_POOL_SIZE,
  SANDBOX_WORKER_SOURCE,
  UNSETTLED_TOOL_CODE,
} from "@/modules/gateway/constants/sandbox.constants";
import type { ExecuteOutput, ToolFn, ToolNamespace, ToolWatch } from "@/modules/gateway/types/gateway.types";
import type {
  SandboxLimits,
  SandboxManifest,
  SandboxOutcome,
  SandboxToHost,
  SandboxToWorker,
} from "@/modules/gateway/types/sandbox.types";
import { publicError } from "@/shared/http";

const idle: Worker[] = [];

let workerUrl: URL | undefined;

export const findWorker = (base: string = import.meta.url) => {
  const local = new URL("./sandbox.worker.ts", base);
  if (existsSync(fileURLToPath(local))) return local;
  const root = new URL(".", base);
  const parts = SANDBOX_WORKER_SOURCE.split("/");
  const bundled = parts
    .map((_, index) => new URL(`${parts.slice(index).join("/")}.js`, root))
    .find((url) => existsSync(fileURLToPath(url)));
  if (!bundled) throw new Error(SANDBOX_MESSAGES.workerMissing);
  return bundled;
};

const spawnWorker = () => {
  workerUrl ??= findWorker();
  return new Worker(workerUrl);
};

const takeWorker = () => {
  const worker = idle.pop() ?? spawnWorker();
  worker.ref();
  return worker;
};

const releaseWorker = (worker: Worker) => {
  worker.onmessage = null;
  worker.onerror = null;
  if (idle.length >= SANDBOX_POOL_SIZE) return worker.terminate();
  worker.unref();
  idle.push(worker);
};

const parseToolArgs = (text: string): ToolArgs | null => {
  const parsed = attemptSync(() => JSON.parse(text) as unknown, "INVALID_INPUT");
  if (parsed.error) return null;
  const value = parsed.data;
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as ToolArgs) : null;
};

const resolveTool = async (tools: ToolNamespace, source: string, name: string): Promise<Result<ToolFn>> => {
  const entry = Object.hasOwn(tools, source) ? tools[source] : undefined;
  if (typeof entry === "function") return entry(name);
  const tool = entry && Object.hasOwn(entry, name) ? entry[name] : undefined;
  return tool ? ok(tool) : fail("TOOL_NOT_FOUND", SANDBOX_MESSAGES.missingTool(source, name));
};

const callTool = async (
  tools: ToolNamespace,
  source: string,
  name: string,
  argsText: string,
): Promise<Result<unknown>> => {
  const resolved = await attempt(() => resolveTool(tools, source, name), "TOOL_FAILED");
  const tool = resolved.error ? resolved : resolved.data;
  if (tool.error) return tool;
  const args = parseToolArgs(argsText);
  if (!args) return fail("INVALID_INPUT", SANDBOX_MESSAGES.invalidArgs);
  const called = await attempt(() => tool.data(args), "TOOL_FAILED");
  return called.error ? called : called.data;
};

const toolReply = (result: Result<unknown>): { text: string; code: ErrorCode | null } => {
  const visible = result?.error ? { ...result, error: publicError(result.error) } : result;
  const text = attemptSync(() => JSON.stringify(visible), "TOOL_FAILED").data;
  if (!text) {
    return { text: JSON.stringify(fail("TOOL_FAILED", SANDBOX_MESSAGES.invalidToolResult)), code: "TOOL_FAILED" };
  }
  return { text, code: result?.error?.code ?? null };
};

const settleWatched = async (calls: Promise<ErrorCode | null>[], remainingMs: number) => {
  if (calls.length === 0) return [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<ErrorCode>((resolve) => {
    timer = setTimeout(() => resolve(UNSETTLED_TOOL_CODE), Math.max(0, remainingMs));
  });
  try {
    return await Promise.all(calls.map((call) => Promise.race([call, expired])));
  } finally {
    clearTimeout(timer);
  }
};

export const runInSandbox = async (
  code: string,
  tools: ToolNamespace,
  limits: SandboxLimits,
  watch?: ToolWatch,
  input?: string,
): Promise<Result<ExecuteOutput>> => {
  const startedAt = performance.now();
  const watched: Promise<ErrorCode | null>[] = [];
  let worker: Worker | undefined;
  let killTimer: ReturnType<typeof setTimeout> | undefined;
  try {
    const source = `${code}`;
    const manifest: SandboxManifest = Object.fromEntries(
      Object.entries(tools).map(([name, entry]) => [name, typeof entry === "function" ? null : Object.keys(entry)]),
    );
    const running = takeWorker();
    worker = running;
    const outcome = Promise.withResolvers<SandboxOutcome>();
    const send = (message: SandboxToWorker) => running.postMessage(message);
    running.onmessage = (event: MessageEvent<SandboxToHost>) => {
      const message = event.data;
      if (message.type === "done") return outcome.resolve({ result: message.result, healthy: message.healthy });
      const settling = callTool(tools, message.source, message.name, message.args).then((result) => {
        const { text, code } = toolReply(result);
        if (worker === running) send({ type: "reply", id: message.id, text });
        return code;
      });
      if (watch?.sources.has(message.source)) watched.push(settling);
    };
    running.onerror = (event) => {
      event.preventDefault();
      outcome.resolve({ result: fail("EXECUTE_FAILED", event.message || "sandbox falhou"), healthy: false });
    };
    killTimer = setTimeout(
      () => outcome.resolve({ result: fail("EXECUTE_FAILED", SANDBOX_MESSAGES.wall(limits)), healthy: false }),
      limits.wallMs + SANDBOX_KILL_GRACE_MS,
    );
    send({ type: "run", code: source, manifest, limits, input });
    const { result, healthy } = await outcome.promise;
    worker = undefined;
    if (healthy) releaseWorker(running);
    else running.terminate();
    if (result.error || !watch) return result;
    const codes = await settleWatched(watched, limits.wallMs - (performance.now() - startedAt));
    for (const code of codes) watch.onSettled(code);
    return result;
  } catch (error) {
    worker?.terminate();
    return fail("EXECUTE_FAILED", errorMessage(error));
  } finally {
    clearTimeout(killTimer);
  }
};
