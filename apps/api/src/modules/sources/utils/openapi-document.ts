import type { OpenApiDocument } from "@/modules/connectors/types/connector.types";

const VERSION_PATTERN = /^\d+(\.\d+)*([-+.][0-9a-z.-]+)?$/i;

export const isRecord = <T>(value: T): value is T & Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isVersion = (value: unknown) =>
  (typeof value === "string" || typeof value === "number") && VERSION_PATTERN.test(String(value).trim());

export const isOpenApiDocument = (value: unknown): value is OpenApiDocument => {
  if (!isRecord(value)) return false;
  const { openapi, swagger, paths } = value;
  if (paths !== undefined && !isRecord(paths)) return false;
  return isVersion(openapi) || isVersion(swagger) || paths !== undefined;
};
