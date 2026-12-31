import { attempt, attemptSync, fail, ok, type OpenApiConfig, type Result } from "@runelay/shared";
import {
  DOT_SEGMENT_MESSAGE,
  ERROR_BODY_PREVIEW,
  OPENAPI_VERBS,
  OPERATION_ORIGIN_MESSAGE,
} from "@/modules/connectors/constants/connector.constants";
import type {
  Connection,
  HttpVerb,
  JsonSchema,
  OpenApiDocument,
  OpenApiOperation,
  OpenApiParameter,
  Tool,
  ToolArgs,
} from "@/modules/connectors/types/connector.types";
import { hasDotSegment, isBlankValue } from "@/modules/connectors/utils/dot-segments";
import { newRefBudget, resolveRefs } from "@/modules/connectors/utils/resolve-refs";
import {
  MAX_REF_NODES,
  MAX_RESPONSE_BYTES,
  MAX_SPEC_BYTES,
  MAX_SPEC_REF_NODES,
  SPEC_FETCH_TIMEOUT_MS,
} from "@/modules/sources/constants/network.constants";
import { OPENAPI_MESSAGES } from "@/modules/sources/constants/openapi.constants";
import type { SourceKey } from "@/modules/sources/types/source.types";
import { guardedFetch } from "@/modules/sources/utils/guarded-fetch";
import { isOpenApiDocument, isRecord } from "@/modules/sources/utils/openapi-document";
import { readTextLimited } from "@/modules/sources/utils/read-limited";

const fetchSpec = async (url: string) => {
  const response = await guardedFetch(url, { signal: AbortSignal.timeout(SPEC_FETCH_TIMEOUT_MS) });
  if (response.ok) return readTextLimited(response, MAX_SPEC_BYTES);
  await response.body?.cancel();
  throw new Error(OPENAPI_MESSAGES.status(response.status));
};

const loadDocument = async (spec: string): Promise<OpenApiDocument> => {
  if (spec.length > MAX_SPEC_BYTES) throw new Error(`A spec passou do limite de ${MAX_SPEC_BYTES} bytes.`);
  const text = /^https?:\/\//.test(spec) ? await fetchSpec(spec) : spec;
  const parsed = attemptSync(
    () => (text.trim().startsWith("{") ? JSON.parse(text) : Bun.YAML.parse(text)) as unknown,
    "CONNECTION_FAILED",
  );
  if (parsed.error) throw new Error(OPENAPI_MESSAGES.unreadable);
  if (!isOpenApiDocument(parsed.data)) throw new Error(OPENAPI_MESSAGES.notSpec);
  return parsed.data;
};

const declaredServer = (doc: OpenApiDocument) => {
  const server = doc.servers?.[0];
  if (server)
    return server.url.replace(/\{([^{}]+)\}/g, (placeholder, name: string) =>
      String(server.variables?.[name]?.default ?? placeholder),
    );
  return doc.host ? `${doc.schemes?.[0] ?? "https"}://${doc.host}${doc.basePath ?? ""}` : "";
};

const resolveBaseUrl = (doc: OpenApiDocument, config: Pick<OpenApiConfig, "spec" | "baseUrl">) => {
  if (config.baseUrl) return config.baseUrl.replace(/\/$/, "");
  const declared = declaredServer(doc);
  const base = /^https?:\/\//.test(config.spec) ? new URL(declared, config.spec).toString() : declared;
  return base.replace(/\/$/, "");
};

const buildInputSchema = (
  parameters: OpenApiParameter[],
  operation: OpenApiOperation,
  body?: JsonSchema,
): JsonSchema => {
  const properties: Record<string, JsonSchema> = {};
  const required: string[] = [];
  for (const parameter of parameters) {
    if (parameter.in !== "path" && parameter.in !== "query" && parameter.in !== "header") continue;
    properties[parameter.name] = {
      ...(parameter.schema ?? { type: parameter.type ?? "string" }),
      description: parameter.description,
    };
    if (parameter.required) required.push(parameter.name);
  }
  if (body) {
    properties.body = body;
    if (operation.requestBody?.required) required.push("body");
  }
  return { type: "object", properties, required };
};

const callOperation = async (
  request: { baseUrl: string; path: string; verb: HttpVerb; parameters: OpenApiParameter[]; config: OpenApiConfig },
  args: ToolArgs,
): Promise<Result<unknown>> => {
  const { baseUrl, path, verb, parameters, config } = request;
  const blank = [...path.matchAll(/\{([^}]+)\}/g)].some(([, key = ""]) => isBlankValue(args[key]));
  const filled = path.replace(/\{([^}]+)\}/g, (_, key: string) => encodeURIComponent(String(args[key])));
  if (blank || hasDotSegment(filled)) return fail("INVALID_INPUT", DOT_SEGMENT_MESSAGE);
  const url = URL.parse(baseUrl + filled);
  if (!url || url.origin !== URL.parse(baseUrl)?.origin) return fail("TOOL_FAILED", OPERATION_ORIGIN_MESSAGE);
  const headers: Record<string, string> = { accept: "application/json", ...config.headers };
  for (const [key, value] of Object.entries(config.query)) url.searchParams.set(key, value);
  for (const parameter of parameters) {
    const value = args[parameter.name];
    if (value === undefined) continue;
    const serialized = typeof value === "object" ? JSON.stringify(value) : String(value);
    if (parameter.in === "query") url.searchParams.set(parameter.name, serialized);
    if (parameter.in === "header") headers[parameter.name] = serialized;
  }
  if (args.body !== undefined) headers["content-type"] = "application/json";

  const response = await attempt(
    () =>
      guardedFetch(url, {
        method: verb.toUpperCase(),
        headers,
        body: args.body === undefined ? undefined : JSON.stringify(args.body),
      }),
    "TOOL_FAILED",
  );
  if (response.error) return response;
  const read = await attempt(() => readTextLimited(response.data, MAX_RESPONSE_BYTES), "TOOL_FAILED");
  if (read.error) return read;
  const text = read.data;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  if (!response.data.ok) {
    const preview = (typeof data === "string" ? data : JSON.stringify(data)).slice(0, ERROR_BODY_PREVIEW);
    return fail("TOOL_FAILED", `${response.data.status} ${preview}`, { status: response.data.status });
  }
  return ok(data);
};

const buildTools = (source: string, doc: OpenApiDocument, config: OpenApiConfig, baseUrl: string): Tool[] => {
  const specBudget = newRefBudget(MAX_SPEC_REF_NODES);
  const tools: Tool[] = [];
  let malformed = 0;
  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    if (!isRecord(item)) {
      malformed += 1;
      continue;
    }
    for (const verb of OPENAPI_VERBS) {
      const operation = item[verb];
      if (operation === undefined) continue;
      if (!isRecord(operation)) {
        malformed += 1;
        continue;
      }
      const budget = newRefBudget(MAX_REF_NODES, specBudget);
      const parameters = resolveRefs([...(item.parameters ?? []), ...(operation.parameters ?? [])], doc, budget);
      const body = resolveRefs(operation.requestBody, doc, budget)?.content?.["application/json"]?.schema;
      tools.push({
        name: (operation.operationId ?? `${verb}_${path}`).replace(/[^a-zA-Z0-9_]+/g, "_").replace(/^_|_$/g, ""),
        source,
        description:
          [operation.summary, operation.description].filter(Boolean).join("\n\n").slice(0, 1000) ||
          `${verb.toUpperCase()} ${path}`,
        inputSchema: buildInputSchema(parameters, operation, body),
        readOnly: verb === "get",
        call: (args) => callOperation({ baseUrl, path, verb, parameters, config }, args),
      });
    }
  }
  if (tools.length === 0 && malformed > 0) throw new Error(OPENAPI_MESSAGES.malformed);
  return tools;
};

export const findSpecBaseUrl = async (spec: string): Promise<Result<string>> => {
  const doc = await attempt(() => loadDocument(spec), "CONNECTION_FAILED");
  if (doc.error) return doc;
  const base = attemptSync(
    () => (declaredServer(doc.data) ? resolveBaseUrl(doc.data, { spec, baseUrl: null }) : null),
    "CONNECTION_FAILED",
  );
  if (base.error) return base;
  return base.data ? ok(base.data) : fail("CONNECTION_FAILED", "A especificação não declara o endereço da API.");
};

export const connectOpenApi = async (
  { name: source }: SourceKey,
  config: OpenApiConfig,
): Promise<Result<Connection>> => {
  const doc = await attempt(() => loadDocument(config.spec), "CONNECTION_FAILED");
  if (doc.error) return doc;
  const baseUrl = resolveBaseUrl(doc.data, config);
  const tools = attemptSync(() => buildTools(source, doc.data, config, baseUrl), "CONNECTION_FAILED");
  if (tools.error) return tools;
  return ok({ tools: tools.data, close: async () => {} });
};
