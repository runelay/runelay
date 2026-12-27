import { fail, ok, type Result } from "@runelay/shared";
import { listSourceTools, toolsRevision } from "@/modules/connectors/services/connection.service";
import type { Tool } from "@/modules/connectors/types/connector.types";
import { CODEMODE_MESSAGES } from "@/modules/gateway/constants/codemode.constants";
import { EXECUTE_LIMITS } from "@/modules/gateway/constants/sandbox.constants";
import { runInSandbox } from "@/modules/gateway/sandbox/run-in-sandbox";
import { codemodeNamespace, connectorSources } from "@/modules/gateway/services/codemode.service";
import { acquireExecuteSlot, acquireSecretWaitSlot } from "@/modules/gateway/services/gateway-limits";
import { runelayNamespace } from "@/modules/gateway/services/runelay-namespace";
import { callTrackedTool, refuseTrackedTool } from "@/modules/gateway/services/tool-call.service";
import type {
  ExecuteOutput,
  GatewayCaller,
  LazyToolSet,
  RunCodeOptions,
  ToolNamespace,
} from "@/modules/gateway/types/gateway.types";
import { toIdentifier } from "@/modules/gateway/utils/schema-to-typescript";
import { countToolResult, createToolTally, reportedToolOutcome } from "@/modules/gateway/utils/tool-outcome";
import { createSecretWait } from "@/modules/secrets/services/secret-wait";
import type { SecretWait } from "@/modules/secrets/types/secret.types";
import { listEnabledSources } from "@/modules/sources/repositories/source.repository";

export const runCode = async (
  caller: GatewayCaller,
  code: string,
  { allowWrites = false, secretWait = {}, failOnToolError = false }: RunCodeOptions = {},
): Promise<Result<ExecuteOutput>> => {
  const slot = acquireExecuteSlot(caller.organizationId);
  if (slot.error) return slot;
  const finished = new AbortController();
  const signal = secretWait.signal ? AbortSignal.any([secretWait.signal, finished.signal]) : finished.signal;
  const acquireSlot = () => acquireSecretWaitSlot(caller.organizationId);
  try {
    const wait = createSecretWait({ ...secretWait, signal, acquireSlot });
    return await runCodeInSlot(caller, code, allowWrites, wait, failOnToolError);
  } finally {
    finished.abort();
    slot.data();
  }
};

const runCodeInSlot = async (
  caller: GatewayCaller,
  code: string,
  allowWrites: boolean,
  secretWait: SecretWait,
  failOnToolError: boolean,
): Promise<Result<ExecuteOutput>> => {
  const { organizationId, viewerId } = caller;
  const listed = listEnabledSources(organizationId, viewerId);
  if (listed.error) return listed;
  const sources = connectorSources(listed.data);
  const loaded = new Map<string, { revision: number; tools: Promise<Result<Tool[]>> }>();
  const toolsOf = (name: string) => {
    const revision = toolsRevision({ organizationId, name });
    const cached = loaded.get(name);
    if (cached?.revision === revision) return cached.tools;
    const tools = listSourceTools({ organizationId, name });
    loaded.set(name, { revision, tools });
    return tools;
  };

  const connector =
    (source: string): LazyToolSet =>
    async (name) => {
      const tools = await toolsOf(source);
      if (tools.error) return tools;
      const tool =
        tools.data.find((candidate) => candidate.name === name) ??
        tools.data.find((candidate) => toIdentifier(candidate.name) === name);
      if (!tool) return fail("TOOL_NOT_FOUND", CODEMODE_MESSAGES.missingTool(source, name));
      if (!allowWrites && tool.readOnly !== true) {
        return refuseTrackedTool(
          caller,
          tool,
          fail("FORBIDDEN", CODEMODE_MESSAGES.writeNeedsApproval(source, tool.name)),
        );
      }
      return ok((args = {}) => callTrackedTool(caller, tool, args));
    };

  const namespace: ToolNamespace = {
    runelay: runelayNamespace(caller, { allowWrites, secretWait }),
    codemode: codemodeNamespace(caller, { sources, toolsOf }),
    ...Object.fromEntries(sources.map(({ name }) => [name, connector(name)])),
  };

  const connectors = new Set(sources.map(({ name }) => name));
  const tally = createToolTally();
  const output = await runInSandbox(code, namespace, EXECUTE_LIMITS, {
    sources: connectors,
    onSettled: (errorCode) => countToolResult(tally, errorCode),
  });
  if (output.error) return output;
  const toolOutcome = reportedToolOutcome(tally, failOnToolError);
  return toolOutcome ? ok({ ...output.data, toolOutcome }) : output;
};
