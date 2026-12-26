/// <reference types="bun" />
import { expect, test } from "bun:test";
import type { ActivityUsageView } from "@runelay/shared";
import { usageMemberOf } from "../activity-member";

const usage: ActivityUsageView = {
  id: "u1",
  name: "Ana",
  image: null,
  calls: 1,
  errors: 0,
  errorRate: 0,
  changePercent: null,
  estimatedTokens: null,
  lastUsedAt: null,
};

test("never takes the key for its author", () => {
  expect(usageMemberOf(usage, "agent")).toBeNull();
  expect(usageMemberOf({ ...usage, member: null }, "agent")).toBeNull();
});

test("uses the attribution the server sent", () => {
  const member = { kind: "multiple", count: 2, unattributed: true } as const;
  expect(usageMemberOf({ ...usage, member }, "agent")).toEqual(member);
});

test("reads the grouped member when the server sends no attribution", () => {
  expect(usageMemberOf(usage, "member")).toEqual({ kind: "member", userId: "u1", name: "Ana", email: "", image: null });
  expect(usageMemberOf({ ...usage, name: null }, "member")).toEqual({ kind: "removed" });
  expect(usageMemberOf({ ...usage, id: null, name: null }, "member")).toBeNull();
});
