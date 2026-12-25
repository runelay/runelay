import { attemptSync, type Result } from "@runelay/shared";
import type { Tool, ToolArgs } from "@/modules/connectors/types/connector.types";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import { hashArgs } from "@/modules/policies/utils/canonical-json";
import type { SourceKey } from "@/modules/sources/types/source.types";
import { TOOL_CACHE_MAX_BYTES } from "@/modules/tool-cache/constants/tool-cache.constants";
import {
  clearSourceCache,
  findCachedValue,
  findCacheTtl,
  storeCachedValue,
} from "@/modules/tool-cache/repositories/tool-cache.repository";
import type { ToolCacheLookup } from "@/modules/tool-cache/types/tool-cache.types";
import { seal, unseal } from "@/shared/crypto";

const sealContext = (organizationId: string, key: string) => ({ table: "tool_cache", row: key, organizationId });

export const toolCacheKey = (caller: GatewayCaller, tool: Tool, args: ToolArgs) =>
  hashArgs([caller.organizationId, tool.source, tool.name, caller.viewerId ?? "", args ?? {}]);

export const lookupToolCache = (caller: GatewayCaller, tool: Tool, args: ToolArgs): ToolCacheLookup | null => {
  if (tool.readOnly !== true) return null;
  const lookup = attemptSync(() => {
    const ttlSeconds = findCacheTtl(caller.organizationId, tool.source);
    if (ttlSeconds <= 0) return null;
    const key = toolCacheKey(caller, tool, args);
    const sealed = findCachedValue(caller.organizationId, key, new Date().toISOString());
    const value = sealed === null ? null : unseal<unknown>(sealed, sealContext(caller.organizationId, key));
    return { key, ttlSeconds, hit: value === null || value.error ? null : { value: value.data } };
  }, "STORAGE_FAILED");
  return lookup.data ?? null;
};

export const settleToolCache = (
  caller: GatewayCaller,
  tool: Tool,
  lookup: ToolCacheLookup | null,
  result: Result<unknown>,
) => {
  if (result.error) return;
  if (tool.readOnly !== true) {
    clearToolCache({ organizationId: caller.organizationId, name: tool.source });
    return;
  }
  if (!lookup) return;
  const value = result.data ?? null;
  if (Buffer.byteLength(JSON.stringify(value)) > TOOL_CACHE_MAX_BYTES) return;
  const now = Date.now();
  attemptSync(
    () =>
      storeCachedValue({
        organizationId: caller.organizationId,
        key: lookup.key,
        source: tool.source,
        tool: tool.name,
        value: seal(value, sealContext(caller.organizationId, lookup.key)),
        expiresAt: new Date(now + lookup.ttlSeconds * 1000).toISOString(),
        createdAt: new Date(now).toISOString(),
      }),
    "STORAGE_FAILED",
  );
};

export const clearToolCache = ({ organizationId, name }: SourceKey) =>
  attemptSync(() => clearSourceCache(organizationId, name), "STORAGE_FAILED");
