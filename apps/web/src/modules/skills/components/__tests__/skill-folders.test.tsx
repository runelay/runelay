/// <reference types="bun" />
import { afterAll, afterEach, expect, test } from "bun:test";
import type { MemoryFolderView, MeView, SkillListItemView } from "@runelay/shared";
import type { QueryClient } from "@tanstack/react-query";
import { act, useState } from "react";
import {
  button,
  click,
  openPanel,
  pickOption,
  restoreGlobals,
  text,
  type,
  wait,
} from "@/modules/drafts/__tests__/panel-dom";

const { meQuery } = await import("@/modules/auth/api/session.api");
const { memoryFoldersQuery } = await import("@/modules/memory/api/memory-folders.api");
const { MemoryFolderSection } = await import("@/modules/memory/components/memory-folder-section");
const { useMoveSkills } = await import("@/modules/skills/hooks/use-move-skills");
const { skillsQuery } = await import("@/modules/skills/api/skills.api");
const { saveShared } = await import("@/modules/shares/utils/save-shared");
const { AddSkillDialog } = await import("../add-skill-dialog");
const { SkillAudience } = await import("../skill-audience");
const { SkillFilterPopover } = await import("../skill-filter-popover");
const { SkillList } = await import("../skill-list");

const folder = (id: string, name: string, parentId: string | null = null): MemoryFolderView => ({
  id,
  name,
  parentId,
  color: "blue",
  image: null,
  position: 0,
  roleIds: null,
  memoryCount: 7,
  skillCount: 2,
});
const FOLDERS = [folder("ops", "Operations"), folder("boss", "Boss", "ops")];

const skill = (slug: string, folderId: string | null = null): SkillListItemView => ({
  slug,
  name: slug,
  description: "",
  enabled: true,
  fileCount: 0,
  visibility: "shared",
  folderId,
  updatedAt: "2026-12-01T00:00:00.000Z",
});
const ME: MeView = {
  user: { id: "u1", name: "Bia", email: "bia@one.test", image: null },
  organization: {
    id: "o1",
    name: "Workshop",
    slug: "workshop",
    logo: null,
    role: "member",
    permissions: ["skills.write", "folders.manage"],
  },
  organizations: [],
};

const seed = (client: QueryClient) => {
  client.setQueryData(meQuery.queryKey, ME);
  client.setQueryData(memoryFoldersQuery.queryKey, FOLDERS);
};

let sent: [string, unknown][] = [];
let refused = false;
const answer = (path: string, method: string, body: unknown) => {
  if (method !== "GET") sent.push([`${method} ${path}`, body]);
  if (refused) return Response.json({ data: null, error: { code: "FORBIDDEN", message: "No" } }, { status: 403 });
  if (path === "/skills/bulk/folder") return { updated: 2 };
  if (path.startsWith("/memory-folders")) return FOLDERS;
  if (path.startsWith("/skills?")) return { items: [skill("a", "ops"), skill("b")], total: 2, nextCursor: null };
  return { ...skill("a"), ...Object(body), body: "", files: [], receivedFrom: null, createdAt: "" };
};

let panel: Awaited<ReturnType<typeof openPanel>>;
afterEach(async () => {
  sent = [];
  refused = false;
  await panel.close();
});
afterAll(restoreGlobals);

const pickFolder = async (name: string) => {
  const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (node) => node.textContent === name,
  );
  if (!option) throw new Error(`folder not rendered: ${name}`);
  await act(() => option.click());
  await wait(20);
};

test("the folder tree counts and filters skills while on the skills page", async () => {
  panel = await openPanel(() => <MemoryFolderSection scope="drawer" />, seed, answer, ["/skills", "/skills/$slug"]);
  const row = () => document.querySelector("li");
  const link = () => row()?.querySelector("a")?.getAttribute("href");
  expect(row()?.textContent).toContain("14");
  expect(link()).toBe("/memory?folder=ops");
  await panel.go("/skills?query=deploy");
  expect(row()?.textContent).toContain("4");
  expect(row()?.textContent).not.toContain("14");
  expect(link()).toBe("/skills?query=deploy&folder=ops");
  await panel.go("/skills?folder=ops");
  expect(row()?.querySelector("a")?.getAttribute("aria-current")).toBe("page");
  expect(link()).toBe("/skills");
  await panel.go("/skills/a");
  expect(link()).toBe("/skills?folder=ops");
});

test("filters by folder on the server and moves the selected skills", async () => {
  panel = await openPanel(
    () => (
      <SkillList query="" folder="none" selecting onStopSelecting={() => undefined} onClearFilters={() => undefined} />
    ),
    seed,
    answer,
  );
  expect(panel.requests).toContain("GET /skills?folder=none&cursor=0&limit=30");
  expect(text()).toContain("Operations");
  await act(() => document.querySelector<HTMLElement>('[aria-label="Select all"]')?.click());
  await wait();
  await click("Move to folder");
  await wait(20);
  await pickFolder("Operations");
  expect(sent).toEqual([["POST /skills/bulk/folder", { slugs: ["a", "b"], folderId: "ops" }]]);
});

function Mover() {
  const move = useMoveSkills();
  return (
    <button type="button" onClick={() => move.mutate({ slugs: ["a", "b"], folderId: null })}>
      Move
    </button>
  );
}

function Browser() {
  const [view, setView] = useState({ folder: "ops", selecting: true });
  return (
    <div>
      <button type="button" onClick={() => setView({ ...view, folder: view.folder === "ops" ? "boss" : "ops" })}>
        Switch
      </button>
      <button type="button" onClick={() => setView({ ...view, selecting: !view.selecting })}>
        Toggle
      </button>
      <SkillList query="" {...view} onStopSelecting={() => undefined} onClearFilters={() => undefined} />
    </div>
  );
}

test("drops the selection when the folder changes, even while the old rows are still shown", async () => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  panel = await openPanel(
    () => <Browser />,
    seed,
    async (path, method, body) => {
      if (path.includes("folder=boss")) await held;
      return answer(path, method, body);
    },
  );
  const selectA = () => act(() => document.querySelector<HTMLElement>('[aria-label="Select a"]')?.click());
  await selectA();
  expect(text()).toContain("1 selected");
  await click("Switch");
  expect(text()).not.toContain("1 selected");
  await selectA();
  expect(text()).not.toContain("1 selected");
  release();
  await wait(20);
  expect(text()).not.toContain("1 selected");
  await selectA();
  expect(text()).toContain("1 selected");
  await click("Switch");
  expect(text()).not.toContain("1 selected");
  await selectA();
  await click("Toggle");
  await click("Toggle");
  expect(text()).not.toContain("1 selected");
});

test("names the restricted folder instead of promising the whole team", async () => {
  panel = await openPanel(
    () => (
      <SkillAudience
        value="shared"
        folder={{ ...folder("ops", "Operations"), roleIds: ["support"] }}
        onChange={() => undefined}
      />
    ),
    seed,
    answer,
  );
  expect(text()).toContain("Only roles with access to the Operations folder see it");
  expect(text()).not.toContain("whole team");
});

test("moves skills at once and restores the list when the server refuses", async () => {
  const key = skillsQuery("").queryKey;
  const page = { items: [skill("a", "ops"), skill("b", "ops")], total: 2, nextCursor: null };
  panel = await openPanel(
    () => <Mover />,
    (client) => {
      seed(client);
      client.setQueryData(key, { pages: [page], pageParams: [0] });
    },
    answer,
  );
  const folders = () => panel.client.getQueryData(key)?.pages[0]?.items.map(({ folderId }) => folderId);
  await click("Move");
  await wait(20);
  expect(sent).toEqual([["POST /skills/bulk/folder", { slugs: ["a", "b"], folderId: null }]]);
  expect(folders()).toEqual([null, null]);
  panel.client.setQueryData(key, { pages: [page], pageParams: [0] });
  refused = true;
  await click("Move");
  await wait(20);
  expect(folders()).toEqual(["ops", "ops"]);
});

test("adds a written skill to the folder being browsed", async () => {
  panel = await openPanel(() => <AddSkillDialog fromList defaultFolderId="ops" />, seed, answer, ["/skills/$slug"]);
  await click("Add skill");
  const write = [...document.querySelectorAll<HTMLElement>('[role="tab"]')].find((tab) =>
    tab.textContent?.includes("Write"),
  );
  await act(() => write?.click());
  await wait(20);
  expect(button("Operations")).toBeTruthy();
  await type(document.querySelector<HTMLInputElement>("form input"), "Deploy");
  await type(document.querySelector<HTMLTextAreaElement>("form textarea"), "Steps");
  await act(() => {
    document.querySelector("form")?.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  });
  await wait(20);
  expect(sent[0]?.[0]).toBe("POST /skills");
  expect(sent[0]?.[1]).toMatchObject({ slug: "deploy", folderId: "ops" });
});

test("saves a skill from a share link in the chosen folder", async () => {
  panel = await openPanel(() => <div />, seed, answer);
  const payload = { name: "Deploy", description: "", body: "Steps", files: [] };
  await saveShared({ kind: "skill", payload }, "one.test", "ops");
  expect(sent[0]?.[1]).toMatchObject({ name: "Deploy", folderId: "ops" });
});

const MANY = Array.from({ length: 450 }, (_, index) => `s${index}`);

function ManyMover() {
  const move = useMoveSkills();
  return (
    <button type="button" onClick={() => move.mutate({ slugs: MANY, folderId: "ops" })}>
      {move.isPending ? "Moving" : `Done ${move.data?.updated} ${move.data?.error ? "partly" : "fully"}`}
    </button>
  );
}

const sizes = () => sent.map(([, body]) => (body as { slugs: string[] }).slugs.length);
const countMoved = (body: unknown) => ({ updated: (body as { slugs: string[] }).slugs.length });

test("moves more skills than one request accepts in batches", async () => {
  panel = await openPanel(
    () => <ManyMover />,
    seed,
    (path, method, body) => {
      answer(path, method, body);
      return path === "/skills/bulk/folder" ? countMoved(body) : FOLDERS;
    },
  );
  await act(() => document.querySelector("button")?.click());
  await wait(30);
  expect(sizes()).toEqual([200, 200, 50]);
  expect(text()).toContain("Done 450 fully");
});

test("stops at a refused batch, keeps what moved and refreshes the list", async () => {
  const key = skillsQuery("").queryKey;
  panel = await openPanel(
    () => <ManyMover />,
    (client) => {
      seed(client);
      client.setQueryData(key, { pages: [{ items: [], total: 0, nextCursor: null }], pageParams: [0] });
    },
    (path, method, body) => {
      refused = sent.length > 0;
      const response = answer(path, method, body);
      return response instanceof Response ? response : countMoved(body);
    },
  );
  await act(() => document.querySelector("button")?.click());
  await wait(30);
  expect(sizes()).toEqual([200, 200]);
  expect(text()).toContain("Done 200 partly");
  expect(panel.client.getQueryState(key)?.isInvalidated).toBe(true);
});

function FilterPage({ initial }: { initial?: string }) {
  const [filters, setFilters] = useState<{ visibility?: "private" | "shared"; folder?: string }>({
    visibility: "shared",
    folder: initial,
  });
  return (
    <div>
      <SkillFilterPopover folders={FOLDERS} {...filters} onChange={setFilters} />
      <SkillList query="" {...filters} onStopSelecting={() => undefined} onClearFilters={() => undefined} />
    </div>
  );
}

test("filters unfiled skills on the server and goes back to all, keeping the visibility", async () => {
  panel = await openPanel(() => <FilterPage />, seed, answer);
  await click("Applied filters");
  expect(button("Folder").textContent).toBe("All");
  await pickOption("Folder", "Unfiled");
  expect(button("Folder").textContent).toBe("Unfiled");
  expect(panel.requests.at(-1)).toBe("GET /skills?visibility=shared&folder=none&cursor=0&limit=30");
  await pickOption("Folder", "All");
  expect(button("Folder").textContent).toBe("All");
  expect(panel.client.getQueryCache().findAll({ queryKey: ["skills", "list"], type: "active" })[0]?.queryKey).toEqual(
    skillsQuery("", "shared").queryKey,
  );
});

test("the folder filter shows the browsed folder and leaves it through All", async () => {
  panel = await openPanel(() => <FilterPage initial="ops" />, seed, answer);
  await click("Applied filters");
  expect(button("Folder").textContent).toBe("Operations");
  await pickOption("Folder", "All");
  expect(button("Folder").textContent).toBe("All");
  expect(panel.requests.at(-1)).toBe("GET /skills?visibility=shared&cursor=0&limit=30");
});
