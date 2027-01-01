import type { ErrorCode, Result, SourceStatus } from "@runelay/shared";
import type { JsonSchema, Tool, ToolArgs } from "@/modules/connectors/types/connector.types";
import type { SecretWaitOptions } from "@/modules/secrets/types/secret.types";

export interface SearchToolsInput {
  query?: string;
  source?: string;
  limit?: number;
}

export interface ContextItemSummary {
  slug: string;
  name: string;
  description: string;
}

export interface SourceContextSummary {
  source: string;
  memories: ContextItemSummary[];
  skills: ContextItemSummary[];
}

export interface ToolSummary {
  readOnly: boolean;
  name: string;
  description: string;
  inputSchema?: JsonSchema;
  context?: SourceContextSummary;
}

export interface ToolOutcome {
  succeeded: number;
  errors: Record<string, number>;
}

export interface ToolTally {
  succeeded: number;
  errors: Map<ErrorCode, number>;
}

export interface ToolWatch {
  sources: ReadonlySet<string>;
  onSettled: (code: ErrorCode | null) => void;
}

export interface ExecuteOutput {
  result: unknown;
  logs: string[];
  toolOutcome?: ToolOutcome;
}

export type ToolFn = (args?: ToolArgs) => Promise<Result<unknown>>;

export type ToolSet = Record<string, ToolFn>;

export type LazyToolSet = (name: string) => Promise<Result<ToolFn>>;

export type ToolNamespace = Record<string, ToolSet | LazyToolSet>;

export interface MethodAccess {
  readOnly: boolean;
  requiresExecuteWrite: boolean;
}

export interface CodemodeEntry extends MethodAccess {
  path: string;
  description: string;
  context?: SourceContextSummary;
}

export interface GatewayCaller {
  organizationId: string;
  apiKeyId: string | null;
  viewerId: string | null;
}

export interface RunCodeOptions {
  allowWrites?: boolean;
  secretWait?: SecretWaitOptions;
  failOnToolError?: boolean;
}

export interface ConnectorCatalog {
  sources: { name: string; status: SourceStatus }[];
  toolsOf: (source: string) => Promise<Result<Tool[]>>;
}
