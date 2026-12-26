/// <reference types="bun" />
import { expect, test } from "bun:test";
import { usageFilterOf } from "@/modules/activity/api/activity-usage.api";
import { callsAccessOf, usageAccessOf } from "../activity-access";

const usage = usageFilterOf({ memberId: "u1", groupBy: "member", days: 7, query: "ana" });

test("keeps the member filter for who manages members", () => {
  expect(callsAccessOf({ memberId: "u1", source: "github" }, ["members.manage"])).toEqual({
    canSeeMembers: true,
    allowed: { memberId: "u1", source: "github" },
  });
  expect(usageAccessOf(usage, ["members.manage"])).toEqual({ canSeeMembers: true, allowed: usage });
});

test("drops only the member filter when the permission is gone", () => {
  expect(callsAccessOf({ memberId: "u1", source: "github" }).allowed).toEqual({
    memberId: undefined,
    source: "github",
  });
  expect(usageAccessOf(usage, ["members.invite"]).allowed).toEqual({
    ...usage,
    groupBy: "agent",
    memberId: undefined,
  });
});
