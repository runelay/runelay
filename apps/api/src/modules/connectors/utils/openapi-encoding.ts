import type {
  JsonSchema,
  OpenApiDocument,
  OpenApiOperation,
  OpenApiParameter,
  ToolArgs,
} from "@/modules/connectors/types/connector.types";
import { isRecord } from "@/modules/sources/utils/openapi-document";

const FORM = "application/x-www-form-urlencoded";
const MULTIPART = "multipart/form-data";
const JSON_TYPE = "application/json";
const OCTETS = "application/octet-stream";
type Encoding = { style?: string; explode?: boolean; contentType?: string; collectionFormat?: string };
type Payload = {
  type: string;
  schema?: JsonSchema;
  required?: boolean;
  encoding?: Record<string, Encoding>;
  fields: OpenApiParameter[];
};
const fileSchema = (schema?: JsonSchema) => schema?.type === "file" || schema?.format === "binary";
const binaryMedia = (type: string) =>
  type === OCTETS || type === "application/pdf" || type === "application/zip" || /^(image|audio|video)\//.test(type);
const jsonMedia = (type: string) => type === JSON_TYPE || type.endsWith("+json");
export const fieldSchema = (p: OpenApiParameter): JsonSchema =>
  p.schema ??
  p.content?.[JSON_TYPE]?.schema ?? {
    type: p.type ?? "string",
    ...(p.items ? { items: p.items } : {}),
    ...(p.format ? { format: p.format } : {}),
  };
export const inputShape = (schema: JsonSchema): JsonSchema => {
  if (fileSchema(schema))
    return {
      oneOf: [
        { type: "string", format: "byte" },
        {
          type: "object",
          required: ["base64"],
          properties: {
            base64: { type: "string", format: "byte" },
            contentType: { type: "string" },
            filename: { type: "string" },
          },
        },
      ],
      description: "Base64 file content",
    };
  if (schema.type === "array" && isRecord(schema.items)) return { ...schema, items: inputShape(schema.items) };
  if (isRecord(schema.properties))
    return {
      ...schema,
      properties: Object.fromEntries(
        Object.entries(schema.properties).map(([k, s]) => [k, isRecord(s) ? inputShape(s) : s]),
      ),
    };
  return schema;
};
export const operationPayload = (
  doc: OpenApiDocument,
  op: OpenApiOperation,
  parameters: OpenApiParameter[],
): Payload => {
  const fields = parameters.filter((p) => p.in === "formData");
  const body = parameters.find((p) => p.in === "body");
  const { content = {}, required } = op.requestBody ?? {};
  const types = Object.keys(content);
  const consumes = op.consumes ?? doc.consumes ?? [];
  const hasFile = fields.some((p) => fileSchema(fieldSchema(p)) || fileSchema(p.items));
  const type =
    types.find(jsonMedia) ??
    types.find((t) => t === MULTIPART || t === FORM) ??
    types[0] ??
    (fields.length
      ? hasFile || (!consumes.includes(FORM) && consumes.includes(MULTIPART))
        ? MULTIPART
        : FORM
      : (consumes.find(jsonMedia) ?? consumes[0] ?? JSON_TYPE));
  return {
    type,
    fields,
    schema:
      content[type]?.schema ?? body?.schema ?? (binaryMedia(type) ? { type: "string", format: "binary" } : undefined),
    required: required ?? body?.required,
    encoding: content[type]?.encoding,
  };
};
const scalar = (value: unknown) => (typeof value === "object" ? JSON.stringify(value) : String(value));
const delimiter = (encoding: Encoding) => {
  switch (encoding.collectionFormat ?? encoding.style) {
    case "multi":
      return null;
    case "pipes":
    case "pipeDelimited":
      return "|";
    case "ssv":
    case "spaceDelimited":
      return " ";
    case "tsv":
      return "\t";
    case "csv":
    case "simple":
      return ",";
    default:
      return encoding.explode === false ? "," : null;
  }
};
export const queryString = (parameters: OpenApiParameter[], args: ToolArgs, swagger: boolean) => {
  const parts: string[] = [];
  for (const p of parameters) {
    if (p.in !== "query" || !Object.hasOwn(args, p.name)) continue;
    const value = args[p.name];
    if (value === undefined) continue;
    const prefix = encodeURIComponent(p.name) + "=";
    if (!Array.isArray(value) || p.content?.[JSON_TYPE]) {
      parts.push(prefix + encodeURIComponent(scalar(value)));
      continue;
    }
    const values = value.map((item) => encodeURIComponent(scalar(item)));
    const sep = delimiter(swagger && !p.collectionFormat ? { collectionFormat: "csv" } : p);
    if (sep === null) {
      for (const item of values) parts.push(prefix + item);
    } else parts.push(prefix + values.join(sep === " " ? "%20" : sep === "\t" ? "%09" : sep));
  }
  return parts.join("&");
};
const fileContent = (value: unknown, fallback: string) => {
  const { base64, filename, contentType } = isRecord(value)
    ? value
    : { base64: value, filename: undefined, contentType: undefined };
  if (typeof base64 !== "string" || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64) || base64.length % 4 === 1)
    throw new Error("Arquivo em Base64 inválido.");
  const bytes = Buffer.from(base64, "base64");
  if (
    bytes.toString("base64").replace(/=+$/, "") !== base64.replace(/=+$/, "") ||
    (base64.includes("=") && base64.length % 4 !== 0)
  )
    throw new Error("Arquivo em Base64 inválido.");
  const mime = contentType ?? fallback;
  if (typeof mime !== "string" || !/^[\w.+-]+\/[\w.+-]+$/.test(mime)) throw new Error("Tipo de arquivo inválido.");
  if (filename !== undefined && (typeof filename !== "string" || /[\r\n\0]/.test(filename)))
    throw new Error("Nome de arquivo inválido.");
  return { bytes, mime, name: typeof filename === "string" ? filename : "file" };
};
const encodeForm = (form: URLSearchParams | FormData, payload: Payload, params: ToolArgs) => {
  const props = payload.schema?.properties;
  for (const [name, value] of Object.entries(params)) {
    if (value == null) continue;
    const p = payload.fields.find((field) => field.name === name);
    if (payload.fields.length && !p) continue;
    const property = isRecord(props) ? props[name] : undefined;
    const schema = p ? fieldSchema(p) : isRecord(property) ? property : {};
    const encoding: Encoding = p ?? payload.encoding?.[name] ?? {};
    const sep = delimiter(p && !p.collectionFormat ? { collectionFormat: "csv" } : encoding);
    const file = fileSchema(schema) || (isRecord(schema.items) && fileSchema(schema.items));
    if (!file && Array.isArray(value) && (schema.type === "string" || jsonMedia(encoding.contentType ?? ""))) {
      form.append(name, JSON.stringify(value));
      continue;
    }
    const values = Array.isArray(value) ? value.filter((item) => item != null) : [value];
    if (!file && Array.isArray(value) && sep !== null) {
      form.append(name, values.map(scalar).join(sep));
      continue;
    }
    for (const item of values) {
      if (form instanceof FormData && (file || (isRecord(item) && typeof item.base64 === "string"))) {
        const { bytes, name: filename, mime } = fileContent(item, encoding.contentType ?? OCTETS);
        form.append(name, new Blob([bytes], { type: mime }), filename);
      } else form.append(name, scalar(item));
    }
  }
  return form;
};
export const encodePayload = (payload: Payload, args: ToolArgs, headers: Headers) => {
  const { type, fields, schema } = payload;
  const body = fields.length ? args : args.body;
  if (body === undefined) return;
  headers.delete("content-type");
  if (type === FORM || type === MULTIPART) {
    if (!isRecord(body)) throw new Error("O formulário exige campos nomeados.");
    if (type === MULTIPART) return encodeForm(new FormData(), payload, body);
    headers.set("content-type", FORM);
    return encodeForm(new URLSearchParams(), payload, body).toString();
  }
  if (
    !jsonMedia(type) &&
    (fileSchema(schema) || binaryMedia(type) || (isRecord(body) && typeof body.base64 === "string"))
  ) {
    const { bytes, mime } = fileContent(body, type);
    headers.set("content-type", mime);
    return bytes;
  }
  headers.set("content-type", type);
  return jsonMedia(type) ? JSON.stringify(body) : scalar(body);
};
export const decodePayload = (bytes: Uint8Array, header: string | null): unknown => {
  const type = header?.split(";")[0]?.trim().toLowerCase() ?? "";
  const textLike =
    type.startsWith("text/") ||
    jsonMedia(type) ||
    type.endsWith("+xml") ||
    /^application\/(?:xml|javascript|x-www-form-urlencoded|yaml|x-yaml|graphql|x-ndjson|ndjson)$/.test(type);
  if (type && !textLike) return { base64: Buffer.from(bytes).toString("base64"), contentType: type };
  const text = new TextDecoder().decode(bytes);
  if (!type && (bytes.some((byte) => byte < 9 || (byte > 13 && byte < 32)) || text.includes("\uFFFD")))
    return { base64: Buffer.from(bytes).toString("base64"), contentType: OCTETS };
  if (type && !jsonMedia(type)) return text;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};
