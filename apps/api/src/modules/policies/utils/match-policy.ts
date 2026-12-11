import { POLICY_WILDCARD, type PolicyCondition, type PolicyView } from "@runelay/shared";

const MISSING = Symbol("missing");

const valueAt = (args: unknown, path: string): unknown => {
  let current: unknown = args;
  for (const segment of path.split(".")) {
    if (Array.isArray(current) && /^\d+$/.test(segment)) {
      const index = Number(segment);
      if (index >= current.length) return MISSING;
      current = current[index];
    } else if (current !== null && typeof current === "object" && Object.hasOwn(current, segment)) {
      current = (current as Record<string, unknown>)[segment];
    } else {
      return MISSING;
    }
    if (current === undefined) return MISSING;
  }
  return current;
};

const asNumber = (value: unknown): number | null => {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const compare = (actual: unknown, expected: unknown, check: (left: number, right: number) => boolean) => {
  const left = asNumber(actual);
  const right = asNumber(expected);
  return left !== null && right !== null && check(left, right);
};

const contains = (actual: unknown, expected: unknown) => {
  if (typeof actual === "string") return typeof expected === "string" && actual.includes(expected);
  if (Array.isArray(actual)) return actual.some((item) => item === expected);
  return false;
};

export const conditionMatches = (args: unknown, { path, op, value }: PolicyCondition): boolean => {
  const actual = valueAt(args, path);
  if (actual === MISSING) return op === "neq";
  const expected = value ?? null;
  switch (op) {
    case "exists":
      return true;
    case "eq":
      return actual === expected;
    case "neq":
      return actual !== expected;
    case "gt":
      return compare(actual, expected, (left, right) => left > right);
    case "gte":
      return compare(actual, expected, (left, right) => left >= right);
    case "lt":
      return compare(actual, expected, (left, right) => left < right);
    case "lte":
      return compare(actual, expected, (left, right) => left <= right);
    case "contains":
      return contains(actual, expected);
  }
};

export const targetMatches = (pattern: string, value: string) => {
  if (pattern === POLICY_WILDCARD) return true;
  if (pattern.endsWith(POLICY_WILDCARD)) return value.startsWith(pattern.slice(0, -1));
  return pattern === value;
};

export const policyMatches = (policy: PolicyView, source: string, tool: string, args: unknown) =>
  policy.enabled &&
  targetMatches(policy.source, source) &&
  targetMatches(policy.tool, tool) &&
  policy.conditions.every((condition) => conditionMatches(args, condition));

export const firstMatchingPolicy = (policies: PolicyView[], source: string, tool: string, args: unknown) =>
  policies.find((policy) => policyMatches(policy, source, tool, args)) ?? null;
