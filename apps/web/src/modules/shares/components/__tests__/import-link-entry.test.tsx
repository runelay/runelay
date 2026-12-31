import { afterAll, expect, test } from "bun:test";
import { button, click, openPanel, restoreGlobals, text, type } from "@/modules/drafts/__tests__/panel-dom";

const { CreateMemoryDialog } = await import("@/modules/memory/components/create-memory-dialog");
const { AddSkillDialog } = await import("@/modules/skills/components/add-skill-dialog");

afterAll(restoreGlobals);

const field = () => document.querySelector<HTMLInputElement>("form input");
const dialogs = () => document.querySelectorAll('[role="dialog"]');
const importAction = "Import from a link";

for (const kind of ["memory", "skill"] as const) {
  test(`returns to the ${kind} draft after cancelling link import without stacking dialogs`, async () => {
    const panel = await openPanel(
      () =>
        kind === "memory" ? (
          <CreateMemoryDialog open allowImport folders={[]} onOpenChange={() => undefined} />
        ) : (
          <AddSkillDialog fromList />
        ),
      () => undefined,
      () => [],
    );
    try {
      if (kind === "skill") {
        expect(text()).not.toContain(importAction);
        await click("Add skill");
      }
      const action = button(importAction);
      expect(action.closest('[role="dialog"]')).toBeTruthy();
      expect(action.closest("form")).toBeNull();
      expect(action.nextElementSibling).toBe(button("Close"));
      expect(action.type).toBe("button");
      expect(action.getAttribute("aria-label")).toBe(importAction);
      expect(action.textContent).toBe("");
      expect(action.querySelector("svg")).toBeTruthy();
      await type(field(), "Draft");
      await click(importAction);
      expect(dialogs()).toHaveLength(1);
      expect(text()).toContain(`Paste the link to a ${kind}.`);
      expect(field()?.value).toBe("");
      await click("Close");
      expect(dialogs()).toHaveLength(1);
      expect(field()?.value).toBe("Draft");
      expect(panel.requests.filter((request) => !request.startsWith("GET"))).toEqual([]);
    } finally {
      await panel.close();
    }
  });
}
