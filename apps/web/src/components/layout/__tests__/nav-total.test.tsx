/// <reference types="bun" />
import { afterAll, afterEach, expect, test } from "bun:test";
import type { KnowledgeCounts } from "@runelay/shared";
import { openPanel, restoreGlobals } from "@/modules/drafts/__tests__/panel-dom";

const { NavTotal } = await import("../nav-total");

let panel: Awaited<ReturnType<typeof openPanel>>;
afterEach(() => panel.close());
afterAll(restoreGlobals);

const show = async (counts: KnowledgeCounts) => {
  panel = await openPanel(
    () => (
      <ul>
        {(["memories", "skills", "pendingProposals"] as const).map((kind) => (
          <li key={kind}>
            <NavTotal kind={kind} />
          </li>
        ))}
      </ul>
    ),
    () => undefined,
    () => counts,
  );
  return [...document.querySelectorAll("li")].map((node) => node.textContent);
};

test("one request fills the three counters and they stop at 99+", async () => {
  expect(await show({ memories: 99, skills: 100, pendingProposals: 3 })).toEqual(["99", "99+", "3"]);
  expect(panel.requests).toEqual(["GET /knowledge/counts"]);
  expect(document.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe("Awaiting review");
});

test("zero is not shown", async () => {
  expect(await show({ memories: 0, skills: 0, pendingProposals: 0 })).toEqual(["", "", ""]);
});
