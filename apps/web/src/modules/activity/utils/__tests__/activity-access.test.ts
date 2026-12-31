/// <reference types="bun" />
import { expect, test } from "bun:test";
import { memoryUsageFilterOf, usageFilterOf } from "@/modules/activity/api/activity-usage.api";
import { callsAccessOf, memoryUsageAccessOf, usageAccessOf } from "../activity-access";
import { usageSearchOf } from "../activity-search";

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

test("memory history follows the same member rule and offers only the periods it has", () => {
  const filter = memoryUsageFilterOf({
    memberId: "u1",
    groupBy: "memory",
    days: 90,
    event: "decision",
    folder: "work",
  });
  expect(filter).toMatchObject({ days: 30, event: "decision", folder: "work", memberId: "u1" });
  expect(memoryUsageAccessOf(filter, ["members.manage"])).toEqual({ canSeeMembers: true, allowed: filter });
  expect(memoryUsageAccessOf(filter, []).allowed).toEqual({ ...filter, memberId: undefined });
});

test("the address accepts the memory view and drops unknown values", () => {
  expect(usageSearchOf({ groupBy: "memory", event: "edited", view: "insights" })).toMatchObject({
    groupBy: "memory",
    event: "edited",
    view: "insights",
  });
  expect(usageSearchOf({ groupBy: "task", event: "tool", view: "other" })).toMatchObject({
    groupBy: undefined,
    event: undefined,
    view: undefined,
  });
});
