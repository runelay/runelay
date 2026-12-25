export const REDACTED = "[segredo]";

const MIN_SECRET_LENGTH = 4;

const formsOf = (value: string) => [value, encodeURIComponent(value), JSON.stringify(value).slice(1, -1)];

export const redactValues = <T>(input: T, values: Iterable<string>): T => {
  const forms = [...new Set([...values].filter((value) => value.length >= MIN_SECRET_LENGTH).flatMap(formsOf))].sort(
    (left, right) => right.length - left.length,
  );
  if (forms.length === 0) return input;
  const clean = (text: string) => forms.reduce((current, form) => current.replaceAll(form, REDACTED), text);
  const walk = (value: unknown): unknown => {
    if (typeof value === "string") return clean(value);
    if (Array.isArray(value)) return value.map(walk);
    if (typeof value !== "object" || value === null) return value;
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [clean(key), walk(entry)]));
  };
  return walk(input) as T;
};
