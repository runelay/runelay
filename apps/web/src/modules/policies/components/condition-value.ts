import type { JsonScalar } from "@runelay/shared";

export const parseConditionValue = (text: string): JsonScalar => {
  const trimmed = text.trim();
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (parsed === null || ["string", "number", "boolean"].includes(typeof parsed)) return parsed as JsonScalar;
  } catch {
    return text;
  }
  return text;
};

export const formatConditionValue = (value: JsonScalar | undefined) => {
  if (value === undefined) return "";
  if (typeof value !== "string") return JSON.stringify(value);
  return typeof parseConditionValue(value) === "string" ? value : JSON.stringify(value);
};
