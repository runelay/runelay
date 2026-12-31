/// <reference types="bun" />
import { expect, test } from "bun:test";
import type { AssistHit, KnowledgeItem } from "@runelay/shared";
import { SENSITIVE_PERMISSIONS, TEAM_PERMISSION_GROUPS, teamPermissionSchema } from "@runelay/shared";
import { canReplace, pageUrl, recovered, requiredConnections, triggerVerdict } from "../model";

const hit: AssistHit = {
  id: "original",
  kind: "memory",
  slug: "schedule",
  name: "Schedule",
  snippet: "Friday",
  description: "",
  folder: null,
  folderId: null,
  updatedAt: "2026-12-01",
  type: "project",
  revision: 2,
  reason: "title",
  confirmedAt: null,
};
const item: KnowledgeItem = {
  ...hit,
  status: "current",
  pinned: false,
  enabled: true,
  confirmedBy: null,
  validUntil: null,
  rationale: null,
  successorSlug: null,
  exceptionSlug: null,
};

test("an example passes only when a wanted skill is matched or an unwanted one stays out", () => {
  const response = { status: "matched" as const, items: [hit], excerptChars: 6 };
  expect(triggerVerdict(response, hit.id, true)).toBe("triggered");
  expect(triggerVerdict({ ...response, status: "ambiguous" }, hit.id, true)).toBe("contested");
  expect(triggerVerdict(response, "another", true)).toBe("missed");
  expect(triggerVerdict(response, hit.id, false)).toBe("unwanted");
  expect(triggerVerdict({ ...response, status: "ambiguous" }, hit.id, false)).toBe("unwanted");
  expect(triggerVerdict({ status: "no_match", items: [], excerptChars: 0 }, hit.id, false)).toBe("quiet");
});

test("only an unambiguous hit on the same identity and revision proves retrieval", () => {
  const response = { status: "matched" as const, items: [hit], excerptChars: 6 };
  expect(recovered(response, hit, hit.id)).toBe(true);
  expect(recovered({ ...response, status: "ambiguous" }, hit, hit.id)).toBe(false);
  expect(recovered({ ...response, items: [] }, hit, hit.id)).toBe(false);
  expect(recovered(response, hit, "recreated")).toBe(false);
  expect(recovered(response, { ...hit, revision: 1 }, hit.id)).toBe(false);
});

test("only a distinct current rule in the same folder can replace a decision", () => {
  const next = { ...item, id: "new", slug: "next" };
  expect(canReplace(item, next)).toBe(true);
  for (const other of [
    item,
    { ...next, pinned: true },
    { ...next, folderId: "private" },
    { ...next, validUntil: "2027" },
    { ...next, status: "expired" as const },
  ])
    expect(canReplace(item, other)).toBe(false);
});

test("search and cursor go to the server without interpolating query syntax", () => {
  const url = new URL(
    pageUrl("/knowledge/proposals", { q: "A & B", state: "pending", kind: undefined }, 45),
    "https://example.test",
  );
  expect(Object.fromEntries(url.searchParams)).toEqual({ limit: "15", cursor: "45", q: "A & B", state: "pending" });
});

test("review permission is sensitive and selectable in custom roles", () => {
  expect(teamPermissionSchema.parse("knowledge.review")).toBe("knowledge.review");
  expect(TEAM_PERMISSION_GROUPS.find((group) => group.id === "context")?.permissions).toContain("knowledge.review");
  expect(SENSITIVE_PERMISSIONS).toContain("knowledge.review");
});

test("an exception can use a server-approved parent without allowing a normal replacement", () => {
  const local = { ...item, folderId: "north" };
  const base = { ...item, id: "general", slug: "general", folderId: "delivery" };
  expect(canReplace(local, base)).toBe(false);
  expect(canReplace(local, base, true)).toBe(true);
  expect(canReplace(local, { ...base, pinned: true }, true)).toBe(false);
  expect(canReplace(item, base, true)).toBe(false);
  expect(canReplace(local, { ...base, validUntil: "2027" }, true)).toBe(false);
});

test("operations of the same connection become one line", () => {
  expect(
    requiredConnections([
      { operation: "github.get_commit", connection: "ok" },
      { operation: "github.list_pulls", connection: "ok" },
      { operation: "linear.get_issue", connection: "missing" },
    ]),
  ).toEqual([
    { name: "github", state: "ok", operations: ["github.get_commit", "github.list_pulls"] },
    { name: "linear", state: "missing", operations: ["linear.get_issue"] },
  ]);
});
