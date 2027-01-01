import type { Result } from "@runelay/shared";

export type JsonSchema = Record<string, unknown>;

export type ToolArgs = Record<string, unknown>;

export interface ToolCallContext {
  apiKeyId?: string | null;
  viewerId: string | null;
}

export type ToolCall = (args: ToolArgs, context?: ToolCallContext) => Promise<Result<unknown>>;

export interface Tool {
  name: string;
  source: string;
  description: string;
  inputSchema: JsonSchema;
  readOnly?: boolean;
  bypassCache?: boolean;
  call: ToolCall;
}

export interface Connection {
  tools: Tool[];
  close: () => Promise<void>;
}

export type HttpVerb = "get" | "post" | "put" | "patch" | "delete";

export interface OpenApiParameter {
  name: string;
  in: "path" | "query" | "header" | "cookie" | "body" | "formData";
  collectionFormat?: string;
  style?: string;
  explode?: boolean;
  format?: string;
  items?: JsonSchema;
  content?: Record<string, { schema?: JsonSchema }>;
  required?: boolean;
  description?: string;
  schema?: JsonSchema;
  type?: string;
}

export interface OpenApiOperation {
  consumes?: string[];
  operationId?: string;
  summary?: string;
  description?: string;
  parameters?: OpenApiParameter[];
  requestBody?: {
    required?: boolean;
    content?: Record<
      string,
      { schema?: JsonSchema; encoding?: Record<string, { style?: string; explode?: boolean; contentType?: string }> }
    >;
  };
}

export interface OpenApiDocument {
  swagger?: string;
  consumes?: string[];
  servers?: { url: string; variables?: Record<string, { default?: string } | undefined> }[];
  host?: string;
  basePath?: string;
  schemes?: string[];
  paths?: Record<string, Partial<Record<HttpVerb, OpenApiOperation>> & { parameters?: OpenApiParameter[] }>;
}
