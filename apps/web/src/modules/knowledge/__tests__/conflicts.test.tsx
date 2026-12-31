/// <reference types="bun" />
import { afterAll, afterEach, beforeEach, expect, test } from "bun:test";
import type { KnowledgeConflictPair, TeamPermission } from "@runelay/shared";
import type { ReactNode } from "react";
import { button, click, openPanel, restoreGlobals, text, wait } from "@/modules/drafts/__tests__/panel-dom";
import { CONFLICT, meWith, pageOf, PAIR, refused } from "./knowledge-fixtures";

const { meQuery } = await import("@/modules/auth/api/session.api");
const { ConflictResolution } = await import("../conflict-resolution");
const { Conflicts } = await import("../conflicts");

const IDS = { itemId: CONFLICT.item.id, otherId: CONFLICT.other.id };
const KEEP_FIRST = "Keep this one: 1. Deploy on Monday";
const KEEP_SECOND = "Keep this one: 2. Deploy on Friday";
let shown: () => unknown;
let written: () => unknown;
let sent: unknown[];
let panel: Awaited<ReturnType<typeof openPanel>>;

const show = async (page: ReactNode, permissions: TeamPermission[] = ["memories.write"]) => {
  panel = await openPanel(
    () => page,
    (client) => client.setQueryData(meQuery.queryKey, meWith(permissions)),
    (path, method, body) => {
      if (method !== "GET") {
        sent.push([path, body]);
        return written();
      }
      if (path.startsWith("/knowledge/conflicts/pair?")) return shown();
      if (path.startsWith("/knowledge/conflicts?")) return pageOf([CONFLICT]);
      return [];
    },
  );
  await wait(20);
};
const showPair = (permissions?: TeamPermission[]) => show(<ConflictResolution ids={IDS} search={{}} />, permissions);
const labels = () =>
  [...document.querySelectorAll("button")].map((node) => node.getAttribute("aria-label") ?? node.textContent);

beforeEach(() => {
  shown = () => PAIR;
  written = () => ({ resolved: true });
  sent = [];
});
afterEach(() => panel.close());
afterAll(restoreGlobals);

test("the list filters on the server and does not read any text", async () => {
  await show(<Conflicts search={{ query: "deploy", reason: "conflict", folder: "work" }} onChange={() => undefined} />);
  expect(text()).toContain("Deploy on Monday");
  expect(text()).toContain("Deploy on Friday");
  const asked = panel.requests.filter((request) => request.includes("/knowledge/conflicts"));
  expect(asked).toEqual(["GET /knowledge/conflicts?limit=15&cursor=0&q=deploy&reason=conflict&folderId=work"]);
  expect(document.querySelector("[data-pair]")?.getAttribute("href")).toStartWith("/memory/conflicts/monday/friday");
});

test("keeping one memory sends both versions and goes back to the list after the last pair", async () => {
  await showPair();
  expect(text()).toContain("Monday only");
  await click(KEEP_SECOND);
  await wait(20);
  expect(sent).toEqual([
    ["/knowledge/conflicts/resolve", { keepId: "friday", keepRevision: 5, dropId: "monday", dropRevision: 2 }],
  ]);
  expect(panel.path()).toBe("/memory");
});

test("a version that changed keeps the pair on the screen and reads it again", async () => {
  written = () => refused("VERSION_CONFLICT");
  await showPair();
  await click(KEEP_FIRST);
  await wait(20);
  expect(panel.path()).toBe("/");
  expect(panel.requests.filter((request) => request.includes("/conflicts/pair"))).toHaveLength(2);
  expect(button(KEEP_FIRST).disabled).toBe(false);
});

test("a blocked pair says why and offers only what the person can do", async () => {
  const blocked: KnowledgeConflictPair = {
    ...PAIR,
    conflict: { ...CONFLICT, canDismiss: false },
    canKeepItem: false,
    canKeepOther: false,
    canMerge: false,
    blocked: "permission",
  };
  shown = () => blocked;
  await showPair();
  expect(text()).toContain("you do not have permission to replace one with the other");
  for (const label of [KEEP_FIRST, "Merge both", "Dismiss for everyone"]) expect(labels()).not.toContain(label);
  await panel.close();

  shown = () => ({ ...blocked, blocked: "review" });
  await showPair();
  expect(labels()).toContain("Propose a change");
  expect(labels()).not.toContain(KEEP_FIRST);
  await panel.close();
  await showPair([]);
  expect(labels()).not.toContain("Propose a change");
});

test("a pair out of reach shows no names", async () => {
  shown = () => refused("NOT_FOUND");
  await showPair();
  expect(text()).toContain("This conflict is no longer open");
  expect(text()).not.toContain("Deploy on Monday");
});
