import { type Failure, ok, type Result } from "@runelay/shared";
import { recordToolCall } from "@/modules/activity/repositories/activity.repository";
import type { Tool, ToolArgs } from "@/modules/connectors/types/connector.types";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import { ensurePermission } from "@/modules/organizations/services/permission.service";
import { checkToolPolicy } from "@/modules/policies/services/policy-gate.service";
import { lookupToolCache, settleToolCache } from "@/modules/tool-cache/services/tool-cache.service";

const runTool = async (caller: GatewayCaller, tool: Tool, args: ToolArgs) => {
  const context = { viewerId: caller.viewerId, apiKeyId: caller.apiKeyId };
  if (tool.bypassCache) return { result: await tool.call(args, context), cached: false };
  const lookup = lookupToolCache(caller, tool, args);
  if (lookup?.hit) return { result: ok(lookup.hit.value), cached: true };
  const result = await tool.call(args, { viewerId: caller.viewerId });
  settleToolCache(caller, tool, lookup, result);
  return { result, cached: false };
};

const authorizeCall = (caller: GatewayCaller, tool: Tool, args: ToolArgs) => {
  if (tool.readOnly !== true) {
    const allowed = ensurePermission(caller.organizationId, caller.viewerId, "connections.write");
    if (allowed.error) return allowed;
  }
  return checkToolPolicy(caller, tool.source, tool.name, args);
};

const recordCall = (
  { organizationId, apiKeyId, viewerId }: GatewayCaller,
  { source, name }: Tool,
  result: Result<unknown>,
  { cached, startedAt }: { cached: boolean; startedAt: number },
) =>
  recordToolCall({
    organizationId,
    apiKeyId,
    callerUserId: viewerId,
    source,
    tool: name,
    ok: !result.error,
    errorCode: result.error?.code ?? null,
    cached,
    durationMs: performance.now() - startedAt,
  });

export const callTrackedTool = async (caller: GatewayCaller, tool: Tool, args: ToolArgs): Promise<Result<unknown>> => {
  const startedAt = performance.now();
  const gate = authorizeCall(caller, tool, args);
  const { result, cached } = gate.error ? { result: gate, cached: false } : await runTool(caller, tool, args);
  recordCall(caller, tool, result, { cached, startedAt });
  return result;
};

export const refuseTrackedTool = (caller: GatewayCaller, tool: Tool, refusal: Failure): Failure => {
  recordCall(caller, tool, refusal, { cached: false, startedAt: performance.now() });
  return refusal;
};
