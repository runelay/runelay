import { afterAll, expect, mock, test } from "bun:test";
import type { MemoryFolderView } from "@runelay/shared";
import { button, click, openPanel, restoreGlobals, text, wait } from "@/modules/drafts/__tests__/panel-dom";

const { memoryFoldersQuery } = await import("@/modules/memory/api/memory-folders.api");
const { MemoryFolderSection } = await import("../memory-folder-section");

const folder = (name: string, parentId: string | null = null): MemoryFolderView => ({
  id: name,
  name,
  parentId,
  color: "blue",
  image: null,
  memoryCount: 1,
  skillCount: 0,
  roleIds: null,
  position: 0,
});

afterAll(restoreGlobals);

test("opens one sidebar folder at a time without navigating or hiding its total", async () => {
  const navigate = mock(() => undefined);
  const folders = [folder("Grok"), folder("Boss", "Grok"), folder("Docs"), folder("Notes", "Docs")];
  const panel = await openPanel(
    () => <MemoryFolderSection scope="drawer" onNavigate={navigate} />,
    (client) => client.setQueryData(memoryFoldersQuery.queryKey, folders),
    () => ({ organization: { permissions: [] } }),
  );
  try {
    const toggle = button("Show subfolders of Grok");
    expect(toggle.closest("a")).toBeNull();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.closest("li")?.textContent).toContain("2");
    expect(text()).not.toContain("Boss");
    expect(text()).not.toContain("Notes");
    await click("Show subfolders of Grok");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(text()).toContain("Boss");
    await click("Show subfolders of Docs");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(text()).toContain("Notes");
    await click("Collapse subfolders of Docs");
    await wait(350);
    expect(text()).not.toContain("Notes");
    expect(text()).not.toContain("Boss");
    expect(toggle.closest("li")?.textContent).toContain("2");
    expect(navigate).not.toHaveBeenCalled();
    expect(panel.path()).toBe("/");
  } finally {
    await panel.close();
  }
});
