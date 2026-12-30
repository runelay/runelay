import { describe, expect, test } from "bun:test";
import type { PolicyView } from "@runelay/shared";
import { canonicalJson, hashArgs } from "@/modules/policies/utils/canonical-json";
import { conditionMatches, firstMatchingPolicy, targetMatches } from "@/modules/policies/utils/match-policy";

const ARGS = {
  amount: 1500,
  currency: "brl",
  note: "refund for order 42",
  customer: { id: "cus_1", tags: ["vip", "beta"] },
  items: [{ price: "250.5" }, { price: 10 }],
  empty: null,
};

const policy = (overrides: Partial<PolicyView>): PolicyView => ({
  id: crypto.randomUUID(),
  name: "rule",
  source: "*",
  tool: "*",
  action: "deny",
  conditions: [],
  memberIds: [],
  position: 0,
  enabled: true,
  createdBy: null,
  createdAt: "",
  updatedAt: "",
  ...overrides,
});

describe("conditionMatches", () => {
  test("compares numbers, numeric strings and nested paths", () => {
    expect(conditionMatches(ARGS, { path: "amount", op: "gt", value: 1000 })).toBe(true);
    expect(conditionMatches(ARGS, { path: "amount", op: "gte", value: 1500 })).toBe(true);
    expect(conditionMatches(ARGS, { path: "amount", op: "lt", value: 1000 })).toBe(false);
    expect(conditionMatches(ARGS, { path: "items.0.price", op: "gt", value: 250 })).toBe(true);
    expect(conditionMatches(ARGS, { path: "items.1.price", op: "lte", value: "10" })).toBe(true);
    expect(conditionMatches(ARGS, { path: "currency", op: "gt", value: 1 })).toBe(false);
    expect(conditionMatches({ flag: true }, { path: "flag", op: "gt", value: 0 })).toBe(false);
    expect(conditionMatches({ count: 5 }, { path: "count", op: "contains", value: 5 })).toBe(false);
  });

  test("eq, neq, contains and exists", () => {
    expect(conditionMatches(ARGS, { path: "customer.id", op: "eq", value: "cus_1" })).toBe(true);
    expect(conditionMatches(ARGS, { path: "customer.id", op: "neq", value: "cus_1" })).toBe(false);
    expect(conditionMatches(ARGS, { path: "note", op: "contains", value: "order" })).toBe(true);
    expect(conditionMatches(ARGS, { path: "customer.tags", op: "contains", value: "vip" })).toBe(true);
    expect(conditionMatches(ARGS, { path: "customer.tags", op: "contains", value: "vi" })).toBe(false);
    expect(conditionMatches(ARGS, { path: "empty", op: "exists" })).toBe(true);
    expect(conditionMatches(ARGS, { path: "empty", op: "eq", value: null })).toBe(true);
  });

  test("a missing path only matches neq", () => {
    for (const op of ["eq", "gt", "gte", "lt", "lte", "contains", "exists"] as const) {
      expect(conditionMatches(ARGS, { path: "customer.missing", op, value: 1 })).toBe(false);
    }
    expect(conditionMatches(ARGS, { path: "customer.missing", op: "neq", value: 1 })).toBe(true);
    expect(conditionMatches(ARGS, { path: "items.9.price", op: "neq", value: 1 })).toBe(true);
  });
});

describe("targets and ordering", () => {
  test("matches exact names, prefixes ending in * and *", () => {
    expect(targetMatches("*", "anything")).toBe(true);
    expect(targetMatches("delete_*", "delete_repository")).toBe(true);
    expect(targetMatches("delete_*", "create_repository")).toBe(false);
    expect(targetMatches("create_refund", "create_refund")).toBe(true);
    expect(targetMatches("create_refund", "create_refunds")).toBe(false);
  });

  test("the first enabled policy that matches wins", () => {
    const allow = policy({
      name: "allow small",
      action: "allow",
      conditions: [{ path: "amount", op: "lt", value: 100 }],
    });
    const disabled = policy({ name: "off", action: "allow", enabled: false });
    const approve = policy({ name: "big refunds", source: "stripe", tool: "create_*", action: "approve" });
    const deny = policy({ name: "block all" });
    const ordered = [allow, disabled, approve, deny];
    expect(firstMatchingPolicy(ordered, "stripe", "create_refund", ARGS)?.name).toBe("big refunds");
    expect(firstMatchingPolicy(ordered, "stripe", "create_refund", { amount: 5 })?.name).toBe("allow small");
    expect(firstMatchingPolicy(ordered, "github", "list_repos", ARGS)?.name).toBe("block all");
    expect(firstMatchingPolicy([allow], "github", "list_repos", ARGS)).toBeNull();
  });
});

describe("canonical args", () => {
  test("hashes the same arguments the same way regardless of key order", () => {
    const canonical = canonicalJson({ b: 1, a: { d: [2, { z: 1, y: 2 }], c: 3 } });
    expect(canonical).toBe('{"a":{"c":3,"d":[2,{"y":2,"z":1}]},"b":1}');
    expect(hashArgs({ a: 1, b: 2 })).toBe(hashArgs({ b: 2, a: 1 }));
    expect(hashArgs({ a: 1 })).not.toBe(hashArgs({ a: 2 }));
    expect(hashArgs({ a: 1 })).toMatch(/^[0-9a-f]{64}$/);
  });
});
