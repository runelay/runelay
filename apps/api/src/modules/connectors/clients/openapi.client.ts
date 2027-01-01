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
  OpenApiParameter,
  Tool,
  ToolArgs,
} from "@/modules/connectors/types/connector.types";
import { hasDotSegment, isBlankValue } from "@/modules/connectors/utils/dot-segments";
import {
  decodePayload,
  encodePayload,
  fieldSchema,
  inputShape,
  operationPayload,
  queryString,
} from "@/modules/connectors/utils/openapi-encoding";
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
import { readBytesLimited, readTextLimited } from "@/modules/sources/utils/read-limited";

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

const buildInputSchema = (parameters: OpenApiParameter[], payload: ReturnType<typeof operationPayload>): JsonSchema => {
  const properties: Record<string, JsonSchema> = Object.create(null);
  const required: string[] = [];
  for (const parameter of parameters) {
    if (parameter.in !== "path" && parameter.in !== "query" && parameter.in !== "header" && parameter.in !== "formData")
      continue;
    properties[parameter.name] = {
      ...inputShape(fieldSchema(parameter)),
      ...(parameter.description ? { description: parameter.description } : {}),
    };
    if (parameter.required) required.push(parameter.name);
  }
  if (payload.schema) {
    properties.body = inputShape(payload.schema);
    if (payload.required) required.push("body");
  }
  return { type: "object", properties, required };
};

const callOperation = async (
  request: {
    baseUrl: string;
    path: string;
    verb: HttpVerb;
    parameters: OpenApiParameter[];
    config: OpenApiConfig;
    payload: ReturnType<typeof operationPayload>;
    swagger: boolean;
    slack: boolean;
  },
  args: ToolArgs,
): Promise<Result<unknown>> => {
  const { baseUrl, path, verb, parameters, config } = request;
  const blank = [...path.matchAll(/\{([^}]+)\}/g)].some(([, key = ""]) => isBlankValue(args[key]));
  const filled = path.replace(/\{([^}]+)\}/g, (_, key: string) => encodeURIComponent(String(args[key])));
  if (blank || hasDotSegment(filled)) return fail("INVALID_INPUT", DOT_SEGMENT_MESSAGE);
  const url = URL.parse(baseUrl + filled);
  if (!url || url.origin !== URL.parse(baseUrl)?.origin) return fail("TOOL_FAILED", OPERATION_ORIGIN_MESSAGE);
  const headers = new Headers({ accept: "application/json", ...config.headers });
  for (const [key, value] of Object.entries(config.query)) url.searchParams.set(key, value);
  const encoded = attemptSync(() => {
    for (const p of parameters) {
      if (!Object.hasOwn(args, p.name) || args[p.name] === undefined) continue;
      if (p.in === "query") url.searchParams.delete(p.name);
      if (p.in === "header" && !headers.has(p.name)) {
        const value = args[p.name];
        headers.set(p.name, typeof value === "object" ? JSON.stringify(value) : String(value));
      }
    }
    const query = queryString(parameters, args, request.swagger);
    if (query) url.search += (url.search ? "&" : "?") + query;
    return encodePayload(request.payload, args, headers);
  }, "INVALID_INPUT");
  if (encoded.error) return encoded;
  const response = await attempt(
    () =>
      guardedFetch(url, {
        method: verb.toUpperCase(),
        headers,
        body: encoded.data,
      }),
    "TOOL_FAILED",
  );
  if (response.error) return response;
  const read = await attempt(() => readBytesLimited(response.data, MAX_RESPONSE_BYTES), "TOOL_FAILED");
  if (read.error) return read;
  const data = decodePayload(read.data, response.data.headers.get("content-type"));
  if (!response.data.ok) {
    const preview = (typeof data === "string" ? data : JSON.stringify(data)).slice(0, ERROR_BODY_PREVIEW);
    return fail("TOOL_FAILED", `${response.data.status} ${preview}`, { status: response.data.status });
  }
  if (request.slack && isRecord(data) && data.ok === false) {
    const reason = typeof data.error === "string" ? data.error.slice(0, ERROR_BODY_PREVIEW) : "request_failed";
    return fail("TOOL_FAILED", "Slack: " + reason, { status: response.data.status });
  }
  return ok(data);
};

const buildTools = (source: string, doc: OpenApiDocument, config: OpenApiConfig, baseUrl: string): Tool[] => {
  const specBudget = newRefBudget(MAX_SPEC_REF_NODES);
  const tools: Tool[] = [];
  const slack = baseUrl === "https://slack.com/api";
  const hasSlackToken =
    slack && (new Headers(config.headers).has("authorization") || Object.hasOwn(config.query, "token"));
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
      const resolved = resolveRefs([...(item.parameters ?? []), ...(operation.parameters ?? [])], doc, budget);
      const parameters = [
        ...new Map(
          resolved
            .filter((p) => !(hasSlackToken && p.name === "token" && (p.in === "formData" || p.in === "query")))
            .map((p) => [p.in + ":" + p.name, p]),
        ).values(),
      ];
      const payload = operationPayload(
        doc,
        { ...operation, requestBody: resolveRefs(operation.requestBody, doc, budget) },
        parameters,
      );
      tools.push({
        name: (operation.operationId ?? `${verb}_${path}`).replace(/[^a-zA-Z0-9_]+/g, "_").replace(/^_|_$/g, ""),
        source,
        description:
          [operation.summary, operation.description].filter(Boolean).join("\n\n").slice(0, 1000) ||
          `${verb.toUpperCase()} ${path}`,
        inputSchema: buildInputSchema(parameters, payload),
        readOnly: verb === "get",
        call: (args) =>
          callOperation(
            { baseUrl, path, verb, parameters, config, payload, swagger: Boolean(doc.swagger), slack },
            args,
          ),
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
