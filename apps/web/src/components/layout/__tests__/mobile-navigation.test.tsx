import { afterAll, expect, spyOn, test } from "bun:test";
import { appError, type MeView, type SecretVaultView, type SecretView, type TeamPermission } from "@runelay/shared";
import { act, use, useState } from "react";
import { button, click, openPanel, restoreGlobals, type, wait } from "@/modules/drafts/__tests__/panel-dom";

const { useInfiniteQuery } = await import("@tanstack/react-query");
const { secretsQuery } = await import("@/modules/secrets/api/secrets.api");
const { SecretListPane } = await import("@/modules/secrets/components/secret-list-pane");
const { secretVaultsQuery } = await import("@/modules/secrets/api/secret-vaults.api");
const { meQuery } = await import("@/modules/auth/api/session.api");
const { useLocation } = await import("@tanstack/react-router");
const { MobileTopBar } = await import("../mobile-top-bar");
const { MemorySearch } = await import("@/modules/memory/components/memory-search");
const { MemoryActions } = await import("@/modules/memory/components/memory-actions");
const { AppContent } = await import("../app-content");
const { MobileCreateButton, usePagePermission } = await import("../mobile-create-button");
const { categoryForPath, MOBILE_CATEGORIES } = await import("../nav-items");

afterAll(restoreGlobals);

const me = (permissions: TeamPermission[]): MeView => ({
  user: { id: "user", name: "Mia", email: "mia@example.test", image: null },
  organization: { id: "org-123456", name: "Workshop", slug: "workshop", logo: null, role: "member", permissions },
  organizations: [],
});

const answer = (path: string) => {
  if (path === "/onboarding") return { steps: [] };
  if (path.startsWith("/approvals?")) return { items: [], total: 3, nextCursor: null };
  if (path === "/memory-folders")
    return [{ id: "ops", name: "Operations", parentId: null, memoryCount: 7, roleIds: null, color: "blue" }];
  return [];
};

const layout = () => <AppContent mobile collapsed={false} organizationId="org-123456" />;
const mount = (...permissions: TeamPermission[]) =>
  openPanel(
    () => <div id="list" />,
    (client) => client.setQueryData(meQuery.queryKey, me(permissions)),
    answer,
    ["/skills", "/skills/$slug", "/connectors", "/connectors/$name", "/activity", "/usage"],
    layout,
  );

const shortcuts = () => document.querySelector("[data-mobile-shortcuts]");
const primary = () => document.querySelector("[data-mobile-primary]");
const activeTab = () => primary()?.querySelector('[aria-current="page"]')?.getAttribute("aria-label");
const actions = () => click("Section actions");
const openActions = async () => {
  if (button("Section actions").getAttribute("aria-expanded") !== "true") await actions();
  await wait(25);
};

test("matches tabs on nested routes and leaves secondary pages in More", () => {
  expect(MOBILE_CATEGORIES.map(({ link }) => link.to)).toEqual(["/overview", "/connectors", "/secrets", "/memory"]);
  expect(categoryForPath("/activity").id).toBe("home");
  expect(categoryForPath("/connectors/calendar").id).toBe("connections");
  expect(categoryForPath("/secrets/requests/42").id).toBe("secrets");
  expect(categoryForPath("/memory/notes").id).toBe("context");
  expect(categoryForPath("/skills/review").id).toBe("context");
  expect(categoryForPath("/skills-extra").id).toBe("home");
  for (const path of ["/setup", "/members/roles", "/settings/profile", "/approvals/1"]) {
    expect(MOBILE_CATEGORIES).not.toContain(categoryForPath(path));
  }
});

test("More exposes the account, organization, sections and counts without management actions", async () => {
  const panel = await mount();
  try {
    const labels = [...document.querySelectorAll("[data-mobile-primary] :is(a, button)")].map((item) =>
      item.getAttribute("aria-label"),
    );
    expect(primary()?.textContent).toBe("");
    expect(shortcuts()).toBeNull();
    expect(labels).toEqual(["Home", "Connections", "Secrets", "Context", "More"]);
    await click("More");
    await wait(25);
    const menu = document.querySelector("[data-mobile-more]");
    expect(menu?.closest("[data-radix-popper-content-wrapper]")).toBeTruthy();
    for (const label of ["Agents", "Team", "Account", "Workspace"]) {
      expect(button(label).getAttribute("aria-expanded")).toBe("false");
    }
    expect(menu?.querySelector("a")).toBeNull();
    expect(menu?.textContent).toContain("Workshop");
    expect(menu?.textContent).toContain("Mia");
    expect(menu?.textContent).not.toContain("Operations7");
    expect(menu?.querySelector('a[href^="/memory"], a[href^="/connectors"], a[href="/activity"]')).toBeNull();
    expect(menu?.querySelector('a[href^="/secrets"]')).toBeNull();
    await click("Workspace");
    await wait(25);
    expect(menu?.textContent).toContain("Policies3");
    expect(menu?.querySelector('a[href="/settings/server"]')).toBeTruthy();
    await click("Team");
    expect(button("Workspace").getAttribute("aria-expanded")).toBe("false");
    expect(menu?.querySelector('a[href="/members/roles"]')).toBeTruthy();
    expect(menu?.querySelector('[aria-label="New vault"]')).toBeNull();
    expect(menu?.querySelector('[aria-label="New folder"]')).toBeNull();
    await click("Account");
    expect(button("Account").getAttribute("aria-expanded")).toBe("true");
    expect(menu?.querySelector('a[href="/settings/profile"]')).toBeTruthy();
    await click("Account");
    expect(button("Account").getAttribute("aria-expanded")).toBe("false");
    await act(() => {
      document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(button("More").getAttribute("aria-expanded")).toBe("false");
  } finally {
    await panel.close();
  }
});

test("More and section actions share a single open panel", async () => {
  const panel = await mount();
  try {
    await click("More");
    await openActions();
    expect(button("More").getAttribute("aria-expanded")).toBe("false");
    await click("More");
    expect(button("Section actions").getAttribute("aria-expanded")).toBe("false");
    expect(button("More").getAttribute("aria-expanded")).toBe("true");
    await click("More");
    expect(button("More").getAttribute("aria-expanded")).toBe("false");
  } finally {
    await panel.close();
  }
});

test("folder actions live in Context and navigating closes the active sheet", async () => {
  const panel = await mount("folders.manage", "roles.manage");
  try {
    await click("More");
    await wait(25);
    expect(document.querySelector('a[href^="/secrets?"]')).toBeNull();
    await panel.go("/memory");
    expect(button("More").getAttribute("aria-expanded")).toBe("false");
    await wait(250);
    await openActions();
    expect(shortcuts()?.textContent).toBe("MemoriesSkillsFolders");
    await click("Folders");
    await wait(25);
    expect(button("Folder actions: Operations")).toBeTruthy();
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Operations7");
    await click("New folder");
    await wait(25);
    expect(document.querySelector('[role="dialog"] form')).toBeTruthy();
    await panel.go("/memory?folder=ops");
    await wait(250);
    expect(button("More").getAttribute("aria-expanded")).toBe("false");
    expect(button("Section actions").getAttribute("aria-expanded")).toBe("false");
    await openActions();
    expect(shortcuts()?.querySelector('button[aria-current="page"]')?.textContent).toBe("Folders");
  } finally {
    await panel.close();
  }
});

const openSecrets = (manage: boolean, loading = false) =>
  openPanel(
    () => <div />,
    (client) => client.setQueryData(meQuery.queryKey, me(manage ? ["roles.manage"] : [])),
    (path) => {
      if (loading) return new Promise<never>(() => {});
      if (path === "/secrets/requests") return { items: [{ id: "42" }, { id: "43" }] };
      if (path === "/secrets/vaults")
        return {
          personalCount: 2,
          vaults: [{ id: "team", name: "Workshop", color: "blue", itemCount: 8, canManage: manage }],
        };
      return [];
    },
    ["/secrets", "/secrets/requests", "/secrets/requests/$id"],
    layout,
  );

test("secret shortcuts remain available while vaults and requests are loading", async () => {
  const panel = await openSecrets(false, true);
  try {
    await openActions();
    expect(shortcuts()?.textContent).toBe("OverviewActivityUsage");
    await panel.go("/secrets");
    await openActions();
    expect(shortcuts()?.querySelector('a[aria-current="page"]')?.textContent).toBe("All");
    expect(document.querySelector('a[href="/secrets/requests"]')?.textContent).toBe("Requests");
    await openActions();
    await click("Vaults");
    expect(document.querySelector('[role="dialog"] [data-slot="skeleton"]')).toBeTruthy();
    expect(document.querySelector('[role="dialog"]')?.textContent).not.toContain("New vault");
  } finally {
    await panel.close();
  }
});

test("request details keep the count and the vault selector only shows authorized actions", async () => {
  const panel = await openSecrets(false);
  try {
    await panel.go("/secrets/requests/42");
    await wait(25);
    await openActions();
    expect(document.querySelector('a[href="/secrets/requests"]')?.getAttribute("aria-current")).toBe("page");
    expect(document.querySelector('a[href="/secrets/requests"]')?.textContent).toBe("Requests2");
    await openActions();
    await click("Vaults");
    await wait(25);
    const sheet = document.querySelector('[role="dialog"]');
    expect(sheet?.querySelector('a[href="/secrets?vault=personal"]')?.textContent).toBe("Personal2");
    expect(sheet?.querySelector('a[href="/secrets?vault=team"]')?.textContent).toBe("Workshop8");
    expect(sheet?.textContent).not.toContain("New vault");
    expect(sheet?.querySelector('[aria-haspopup="menu"]')).toBeNull();
    await panel.go("/secrets?vault=team&item=example");
    expect(button("Section actions").getAttribute("aria-expanded")).toBe("false");
    await openActions();
    expect(shortcuts()?.querySelector('button[aria-current="page"]')?.textContent).toBe("Vaults");
    await panel.go("/secrets?vault=unknown");
    await openActions();
    expect(shortcuts()?.textContent).not.toContain("unknown");
  } finally {
    await panel.close();
  }
});

test("a manager can open the existing vault form from the shortcuts", async () => {
  const panel = await openSecrets(true);
  try {
    await panel.go("/secrets");
    await openActions();
    await click("Vaults");
    await wait(25);
    expect(document.querySelector('[aria-label="Vault actions: Workshop"]')).toBeTruthy();
    await click("New vault");
    await wait(25);
    expect(document.querySelector(".vault-dialog form")).toBeTruthy();
    expect(panel.requests).toContain("GET /organizations/roles");
    expect(panel.requests.every((request) => request.startsWith("GET "))).toBe(true);
    await act(() => {
      panel.client.setQueryData(meQuery.queryKey, me([]));
    });
    await wait(25);
    expect(document.querySelector(".vault-dialog form")).toBeNull();
    expect(document.querySelector('[aria-label="Vault actions: Workshop"]')).toBeNull();
    expect(document.querySelector('[role="dialog"]')?.textContent).not.toContain("New vault");
  } finally {
    await panel.close();
  }
});

test.each([
  ["/secrets/vaults", "FORBIDDEN"],
  ["/me", "SESSION_REQUIRED"],
  ["/me", "FORBIDDEN"],
] as const)("keeps vault edits through transient errors on %s but blocks them on %s", async (path, denial) => {
  const panel = await openSecrets(true);
  const network = spyOn(globalThis, "fetch");
  const queryKey: readonly string[] = path === "/me" ? meQuery.queryKey : secretVaultsQuery.queryKey;
  const field = () => document.querySelector<HTMLInputElement>(".vault-dialog input");
  const failRefresh = async (reason: "offline" | "INTERNAL" | "SESSION_REQUIRED" | "FORBIDDEN") => {
    if (reason === "offline") {
      network.mockRejectedValueOnce(new TypeError("offline"));
    } else {
      const error = appError(reason);
      network.mockResolvedValueOnce(Response.json({ data: null, error }, { status: error.status }));
    }
    await act(async () => {
      await panel.client.refetchQueries({ queryKey, exact: true });
    });
    await wait(25);
    expect(network.mock.calls.at(-1)?.[0]).toBe(`/v1${path}`);
    expect(panel.client.getQueryState(queryKey)?.status).toBe("error");
  };

  try {
    await panel.go("/secrets");
    await openActions();
    await click("Vaults");
    await wait(25);
    await act(() => {
      button("Vault actions: Workshop").dispatchEvent(
        new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
      );
    });
    await wait(25);
    const edit = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (item) => item.textContent?.trim() === "Edit vault",
    );
    if (!edit) throw new Error("Missing vault editor");
    await act(() => edit.click());
    await wait(25);
    await type(field(), "Unsaved changes");
    await failRefresh("offline");
    expect(field()?.value).toBe("Unsaved changes");
    await failRefresh("INTERNAL");
    expect(field()?.value).toBe("Unsaved changes");
    await failRefresh(denial);
    expect(panel.client.getQueryData(meQuery.queryKey)?.organization.permissions).toContain("roles.manage");
    expect(field()).toBeNull();
    expect(document.querySelector('a[href="/secrets?vault=team"]')).toBeNull();
    await failRefresh("offline");
    expect(document.querySelector('a[href="/secrets?vault=team"]')).toBeNull();
    expect(document.querySelector('[role="dialog"]')?.textContent).not.toContain("New vault");
  } finally {
    network.mockRestore();
    await panel.close();
  }
});

test("keeps the dock at full size while scrolling and removes viewport state on unmount", async () => {
  const panel = await mount();
  try {
    const nav = document.querySelector(".mobile-navigation");
    const list = document.getElementById("list");
    if (!list || !nav) throw new Error("Missing navigation");
    const scroll = (node: HTMLElement, top: number) => {
      Object.defineProperty(node, "scrollTop", { configurable: true, value: top });
      node.dispatchEvent(new window.Event("scroll"));
    };
    scroll(list, 90);
    expect(nav.hasAttribute("data-compact")).toBe(false);
    scroll(document.body, 0);
    expect(nav.hasAttribute("data-compact")).toBe(false);
    scroll(list, 60);
    expect(nav.hasAttribute("data-compact")).toBe(false);
  } finally {
    await panel.close();
  }
  expect(document.documentElement.hasAttribute("data-mobile-navigation")).toBe(false);
});

test("reserves the visible viewport for the keyboard and releases it after dismissal", async () => {
  const original = Object.getOwnPropertyDescriptor(window, "visualViewport");
  const viewport = Object.assign(new EventTarget(), { height: window.innerHeight, scale: 1, offsetTop: 0 });
  Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
  const root = document.documentElement;
  try {
    const panel = await mount();
    try {
      viewport.height -= 240;
      viewport.offsetTop = 20;
      viewport.dispatchEvent(new window.Event("resize"));
      expect(root.hasAttribute("data-mobile-keyboard")).toBe(true);
      expect(root.style.getPropertyValue("--keyboard-height")).toBe("220px");
      viewport.height = window.innerHeight;
      viewport.dispatchEvent(new window.Event("resize"));
      expect(root.hasAttribute("data-mobile-keyboard")).toBe(false);
      expect(root.style.getPropertyValue("--keyboard-height")).toBe("");
    } finally {
      await panel.close();
    }
    viewport.height -= 240;
    viewport.dispatchEvent(new window.Event("resize"));
    expect(root.hasAttribute("data-mobile-keyboard")).toBe(false);
  } finally {
    if (original) Object.defineProperty(window, "visualViewport", original);
    else Reflect.deleteProperty(window, "visualViewport");
  }
});

function PendingPage({ load }: { load: () => Promise<string> }) {
  const path = useLocation({ select: (location) => location.pathname });
  return <p>{path === "/skills" ? use(load()) : "Ready"}</p>;
}

test("keeps the same navigation, links and indicator through suspended routes and history", async () => {
  const pending = Promise.withResolvers<string>();
  let started = false;
  const load = () => {
    started = true;
    return pending.promise;
  };
  const panel = await openPanel(
    () => <PendingPage load={load} />,
    (client) => client.setQueryData(meQuery.queryKey, me([])),
    answer,
    ["/skills", "/skills/$slug"],
    layout,
  );
  const dock = primary();
  const indicator = dock?.querySelector("[data-mobile-indicator]");
  const context = dock?.querySelector('a[href="/memory"]');
  const trigger = button("Section actions");
  const check = () => {
    expect(document.querySelectorAll("[data-mobile-primary]")).toHaveLength(1);
    expect(primary()).toBe(dock);
    expect(button("Section actions")).toBe(trigger);
    expect(primary()?.querySelector("[data-mobile-indicator]")).toBe(indicator);
    expect(primary()?.querySelector('a[href="/memory"]')).toBe(context);
  };

  try {
    expect(indicator).toBeTruthy();
    expect(context).toBeTruthy();
    await panel.go("/skills");
    expect(started).toBe(true);
    check();
    await act(async () => {
      pending.resolve("Loaded");
      await pending.promise;
    });
    await wait(25);
    expect(document.querySelector("main")?.textContent).toContain("Loaded");
    expect(activeTab()).toBe("Context");
    check();
    await panel.go("/skills/review");
    await openActions();
    expect(shortcuts()?.querySelector('[aria-current="page"]')?.textContent).toBe("Skills");
    check();
    await panel.go("/overview");
    expect(activeTab()).toBe("Home");
    check();
    await panel.back();
    expect(activeTab()).toBe("Context");
    check();
  } finally {
    await panel.close();
  }
});

test("shows direct destinations and resolves connector tabs, detail routes and folder permissions", async () => {
  const panel = await mount();
  try {
    await panel.go("/activity");
    await openActions();
    expect(shortcuts()?.querySelector('[aria-current="page"]')?.textContent).toBe("Activity");
    expect(shortcuts()?.querySelector('a[href="/usage"]')).toBeTruthy();
    await panel.go("/connectors");
    await openActions();
    expect(shortcuts()?.textContent).toBe("CatalogInstalledRefresh");
    expect(shortcuts()?.querySelector('[aria-current="page"]')?.textContent).toBe("Catalog");
    await panel.go("/connectors?tab=installed");
    await openActions();
    expect(shortcuts()?.querySelector('[aria-current="page"]')?.textContent).toBe("Installed");
    await panel.go("/connectors/reconnect");
    await openActions();
    expect(shortcuts()?.querySelector('[aria-current="page"]')?.textContent).toBe("Installed");
    await panel.go("/memory?view=graph");
    await openActions();
    await click("Folders");
    await wait(25);
    const sheet = document.querySelector('[role="dialog"]');
    expect(sheet?.querySelector('a[href*="folder=ops"]')).toBeTruthy();
    expect(sheet?.textContent).not.toContain("New folder");
    expect(sheet?.querySelector('[aria-haspopup="menu"]')).toBeNull();
    await panel.go("/settings/security");
    expect(activeTab()).toBe("More");
    expect(button("Section actions").getAttribute("aria-expanded")).toBe("false");
  } finally {
    await panel.close();
  }
});

function SkillPage({ onCreate }: { onCreate: () => void }) {
  const allowed = usePagePermission("skills.write");
  return allowed ? (
    <MobileCreateButton aria-label="Install skill" onClick={onCreate}>
      Install skill
    </MobileCreateButton>
  ) : null;
}

test("routes a single permitted creation action to the dock and removes it on revocation", async () => {
  let created = 0;
  const panel = await openPanel(
    () => <SkillPage onCreate={() => created++} />,
    (client) => client.setQueryData(meQuery.queryKey, me([])),
    answer,
    [],
    layout,
  );
  const selector = '[aria-label="Install skill"]';
  try {
    expect(document.querySelector(selector)).toBeNull();
    await act(() => {
      panel.client.setQueryData(meQuery.queryKey, me(["skills.write"]));
    });
    await wait(25);
    await openActions();
    expect(document.querySelectorAll(selector)).toHaveLength(1);
    expect(button("Install skill").closest("[data-mobile-shortcuts]")).toBeTruthy();
    await click("Install skill");
    expect(created).toBe(1);
    await act(() => {
      panel.client.setQueryData(meQuery.queryKey, me([]));
    });
    await wait(25);
    expect(document.querySelector(selector)).toBeNull();
  } finally {
    await panel.close();
  }
});

test("keeps memory search and visibility together and opens health only on memory", async () => {
  const searches: string[] = [];
  const panel = await openPanel(
    () => (
      <MemorySearch
        placeholder="Search memories"
        value="example"
        delay={0}
        onSearch={(query) => searches.push(query)}
      />
    ),
    (client) => client.setQueryData(meQuery.queryKey, me([])),
    (path) =>
      path.startsWith("/memories/health?")
        ? { total: 24, staleDays: 30, stale: [], brokenLinks: [], isolated: [] }
        : answer(path),
    [],
    () => (
      <>
        <MobileTopBar mobile onSearch={() => undefined} />
        {layout()}
      </>
    ),
  );
  try {
    expect(document.querySelector('[aria-label="Health"]')).toBeNull();
    const field = document.querySelector<HTMLInputElement>("[data-memory-search] input");
    expect(button("Hide names").closest("[data-memory-search]")).toBeTruthy();
    await click("Hide names");
    expect(button("Show names").getAttribute("aria-pressed")).toBe("true");
    await click("Show names");
    await click("Clear search");
    await wait(10);
    expect(field?.value).toBe("");
    expect(searches).toEqual([""]);
    await panel.go("/memory?view=graph");
    expect(document.querySelector("[data-memory-health]")).toBeNull();
    await click("Health");
    await wait(25);
    expect(document.querySelector("[data-memory-health]")?.textContent).toContain("24");
    await panel.go("/memory/notes");
    expect(document.querySelector('[aria-label="Health"]')).toBeNull();
  } finally {
    await panel.close();
  }
});

function MemoryMenuPage({ onCreate }: { onCreate: () => void }) {
  const [view, setView] = useState<"list" | "graph">("list");
  const canWrite = usePagePermission("memories.write");
  return <MemoryActions canWrite={canWrite} view={view} onViewChange={setView} onCreate={onCreate} />;
}

test("moves create and refresh actions to the section menu and respects permissions", async () => {
  let creates = 0;
  const panel = await openPanel(
    () => <MemoryMenuPage onCreate={() => creates++} />,
    (client) => client.setQueryData(meQuery.queryKey, me(["memories.write", "connections.create"])),
    answer,
    ["/connectors", "/memory/test"],
    layout,
  );
  try {
    await panel.go("/memory/test");
    expect(document.querySelector("main [data-mobile-create]")).toBeNull();
    await openActions();
    expect(shortcuts()?.textContent).toStartWith("ListGraphMemoriesSkillsFolders");
    expect(shortcuts()?.textContent).not.toContain("Import from a link");
    expect(shortcuts()?.querySelectorAll('[role="tablist"]')).toHaveLength(1);
    expect(shortcuts()?.querySelectorAll('[role="tab"]')).toHaveLength(2);
    expect(button("List").getAttribute("aria-selected")).toBe("true");
    expect(button("Graph").getAttribute("aria-selected")).toBe("false");
    await click("Graph");
    expect(button("Section actions").getAttribute("aria-expanded")).toBe("false");
    await openActions();
    expect(shortcuts()?.textContent).toStartWith("ListGraphMemoriesSkillsFolders");
    expect(button("Graph").getAttribute("aria-selected")).toBe("true");
    expect(button("New memory").closest("[data-mobile-shortcuts]")).toBeTruthy();
    await click("New memory");
    expect(creates).toBe(1);
    expect(button("Section actions").getAttribute("aria-expanded")).toBe("false");
    await panel.go("/connectors");
    await openActions();
    expect(button("Refresh")).toBeTruthy();
    await click("Add");
    expect(button("Custom connection")).toBeTruthy();
    await act(() => {
      panel.client.setQueryData(meQuery.queryKey, me([]));
    });
    await wait(25);
    await openActions();
    expect(shortcuts()?.textContent).not.toContain("Add");
    await panel.back();
    await openActions();
    expect(shortcuts()?.textContent).not.toContain("New memory");
  } finally {
    await panel.close();
  }
});

function ResizableShell() {
  const [mobile, setMobile] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setMobile(!mobile)}>
        Resize
      </button>
      <AppContent mobile={mobile} collapsed={false} organizationId="org-123456" />
    </>
  );
}

test("crossing the sidebar breakpoint keeps the current form and its unsaved edits", async () => {
  const panel = await openPanel(
    () => <input aria-label="Draft" />,
    (client) => client.setQueryData(meQuery.queryKey, me([])),
    answer,
    [],
    ResizableShell,
  );
  try {
    const field = document.querySelector<HTMLInputElement>("main input");
    await type(field, "Unpublished role");
    await click("Resize");
    expect(primary()).toBeNull();
    expect(document.querySelector("main input")).toBe(field);
    await click("Resize");
    expect(primary()).toBeTruthy();
    expect(document.querySelector("main input")).toBe(field);
    expect(field?.value).toBe("Unpublished role");
  } finally {
    await panel.close();
  }
});

test("active shortcuts preserve list filters without trapping navigation on detail routes", async () => {
  const panel = await mount();
  try {
    for (const target of [
      "/connectors?tab=catalog&query=calendar&section=demo",
      "/memory?query=team&filter=project&view=graph",
      "/skills?query=review&visibility=private",
    ]) {
      await panel.go(target);
      await openActions();
      const current = shortcuts()?.querySelector<HTMLAnchorElement>('a[aria-current="page"]');
      if (!current) throw new Error("Missing active shortcut");
      const href = new URL(current.href);
      for (const [key, value] of new URL(target, window.location.href).searchParams) {
        expect(href.searchParams.get(key)).toBe(value);
      }
    }
    await panel.go("/skills/review?query=other");
    await openActions();
    expect(shortcuts()?.querySelector('a[aria-current="page"]')?.getAttribute("href")).toBe("/skills");
    await panel.go("/connectors/calendar");
    await openActions();
    const installed = shortcuts()?.querySelector('a[aria-current="page"]');
    expect(installed?.getAttribute("href")).toBe("/connectors?tab=installed");
  } finally {
    await panel.close();
  }
});

const vault: SecretVaultView = {
  id: "team",
  name: "Workshop",
  level: "edit",
  canManage: true,
  access: [],
  itemCount: 1,
  color: "blue",
};
const secret: SecretView = {
  id: "s1",
  name: "Example",
  type: "note",
  fieldNames: null,
  site: null,
  vaultId: vault.id,
  vaultName: vault.name,
  level: "edit",
  apiKeyIds: [],
  approval: "never",
  ownerId: "user",
  receivedFrom: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};
function List() {
  const list = useInfiniteQuery(secretsQuery({ vault: vault.id }));
  return (
    <SecretListPane
      vault={vault}
      filter={{ vault: vault.id }}
      list={list}
      secrets={[secret]}
      opened={false}
      onSearch={() => undefined}
      onTypeChange={() => undefined}
    />
  );
}

test("the list settings editor requires both a verified session and vault management", async () => {
  const panel = await openPanel(
    List,
    (client) => client.setQueryData(meQuery.queryKey, me([])),
    (path) => (path.startsWith("/secrets?") ? { items: [secret], total: 1, nextCursor: null } : answer(path)),
    [],
    layout,
  );
  const network = spyOn(globalThis, "fetch");
  const gear = () => document.querySelector('main [aria-label="Edit vault"]');
  try {
    expect(gear()).toBeNull();
    await act(() => {
      panel.client.setQueryData(meQuery.queryKey, me(["roles.manage"]));
    });
    await wait(25);
    await click("Edit vault");
    await wait(25);
    const field = document.querySelector<HTMLInputElement>(".vault-dialog input");
    await type(field, "Pending vault");
    network.mockRejectedValueOnce(new TypeError("offline"));
    await act(async () => {
      await panel.client.refetchQueries({ queryKey: meQuery.queryKey, exact: true });
    });
    await wait(25);
    expect(document.querySelector(".vault-dialog input")).toBe(field);
    const error = appError("FORBIDDEN");
    network.mockResolvedValueOnce(Response.json({ data: null, error }, { status: error.status }));
    await act(async () => {
      await panel.client.refetchQueries({ queryKey: meQuery.queryKey, exact: true });
    });
    await wait(25);
    expect(panel.client.getQueryData(meQuery.queryKey)?.organization.permissions).toContain("roles.manage");
    expect(gear()).toBeNull();
    expect(document.querySelector(".vault-dialog form")).toBeNull();
    await act(() => {
      panel.client.setQueryData(meQuery.queryKey, me(["roles.manage"]));
    });
    await wait(25);
    expect(gear()).toBeTruthy();
    expect(document.querySelector(".vault-dialog form")).toBeNull();
  } finally {
    network.mockRestore();
    await panel.close();
  }
});
