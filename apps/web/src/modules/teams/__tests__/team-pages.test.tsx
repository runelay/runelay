/// <reference types="bun" />
import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  BUILT_IN_ROLE_PERMISSIONS,
  type MeView,
  type RoleView,
  type TeamEntryView,
  type TeamPermission,
} from "@runelay/shared";
import { environmentManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRouteWithContext, createRouter, RouterProvider } from "@tanstack/react-router";
import { Window } from "happy-dom";
import { act } from "react";
import type { Root } from "react-dom/client";

const dom = new Window({ url: "http://runelay.test/members" });
let answers: Record<string, unknown> = {};
const fakeFetch = async (url: string) =>
  Response.json({ data: answers[url.replace("/v1", "").split("?")[0] ?? ""] ?? [], error: null });
const values: Record<string, unknown> = {
  window: dom,
  document: dom.document,
  navigator: dom.navigator,
  location: dom.location,
  localStorage: dom.localStorage,
  Node: dom.Node,
  Element: dom.Element,
  HTMLElement: dom.HTMLElement,
  SVGElement: dom.SVGElement,
  DocumentFragment: dom.DocumentFragment,
  MutationObserver: dom.MutationObserver,
  NodeFilter: dom.NodeFilter,
  CustomEvent: dom.CustomEvent,
  ResizeObserver: dom.ResizeObserver,
  getComputedStyle: dom.getComputedStyle.bind(dom),
  requestAnimationFrame: dom.requestAnimationFrame.bind(dom),
  cancelAnimationFrame: dom.cancelAnimationFrame.bind(dom),
  scrollTo: () => undefined,
  IS_REACT_ACT_ENVIRONMENT: true,
  fetch: fakeFetch,
};
const originals = Object.keys(values).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
for (const [key, value] of Object.entries(values)) {
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
}
dom.localStorage.setItem("runelay-sound", "off");

const { loadDictionary } = await import("@/lib/i18n/dictionary");
await loadDictionary("en");
const { setLocale } = await import("@/lib/i18n");
await setLocale("en");
const { createRoot } = await import("react-dom/client");
const { Route: MembersRoute } = await import("@/routes/_app/members/index");
const { Route: RolesRoute } = await import("@/routes/_app/members/roles");

const person = (userId: string, role: string, name: string): TeamEntryView => ({
  kind: "member",
  id: `m-${userId}`,
  userId,
  name,
  email: `${userId}@runelay.test`,
  image: null,
  role,
  roleName: role,
  createdAt: "2026-12-01T00:00:00.000Z",
});
const MARINA = person("marina", "owner", "Marina");
const BIA = person("bia", "member", "Bia");

const builtIn = (id: "owner" | "admin" | "member"): RoleView => ({
  id,
  name: id,
  builtIn: true,
  isDefault: id === "member",
  icon: "user",
  color: "gray",
  permissions: [...BUILT_IN_ROLE_PERMISSIONS[id]],
  memberCount: 1,
});

const meAs = (userId: string, role: string, permissions: readonly TeamPermission[]): MeView => {
  const organization = { id: "o1", name: "Oficina", slug: "oficina", logo: null, role };
  return {
    user: { id: userId, name: userId, email: `${userId}@runelay.test`, image: null },
    organization: { ...organization, permissions: [...permissions] },
    organizations: [organization],
  };
};

let root: Root;
let queryClient: QueryClient;

const open = async (path: string, me: MeView, team: TeamEntryView[] = [MARINA, BIA]) => {
  answers = {
    "/me": me,
    "/organizations/roles": [builtIn("owner"), builtIn("admin"), builtIn("member")],
    "/organizations/members": team,
  };
  const rootRoute = createRootRouteWithContext<{ queryClient: QueryClient }>()();
  const mount = (route: typeof MembersRoute | typeof RolesRoute, id: string, path: string) =>
    Reflect.apply(route.update, route, [{ getParentRoute: () => rootRoute, id, path }]);
  const pages = [
    mount(MembersRoute, "/_app/members/", "/members/"),
    mount(RolesRoute, "/_app/members/roles", "/members/roles"),
  ];
  const router = createRouter({
    routeTree: rootRoute.addChildren(pages),
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await router.load();
  await act(async () =>
    root.render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  );
  await act(() => Bun.sleep(10));
};

const text = () => document.body.textContent ?? "";
const placeholder = () => document.querySelector("input[type=search]")?.getAttribute("placeholder");
const cell = (name: string) => document.querySelector(`button[aria-label="Actions for ${name}"]`)?.parentElement;

beforeEach(() => {
  environmentManager.setIsServer(() => false);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  queryClient.clear();
});

afterAll(() => {
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

describe("members page", () => {
  test("a member is not told about invites and sees the way out of the team", async () => {
    await open("/members", meAs("bia", "member", BUILT_IN_ROLE_PERMISSIONS.member));
    expect(placeholder()).toBe("Search by name or email");
    expect(text()).toContain("Actions");
    expect(cell("Marina")).toBeUndefined();
    expect(cell("Bia")?.className).not.toContain("opacity-0");
  });

  test("who invites searches invites too and gets the actions of the others on hover", async () => {
    await open("/members", meAs("marina", "owner", BUILT_IN_ROLE_PERMISSIONS.owner));
    expect(placeholder()).toBe("Search by name, email or invite");
    expect(cell("Marina")).toBeUndefined();
    expect(cell("Bia")?.className).toContain("opacity-0");
  });

  test("an owner alone has no empty actions column", async () => {
    await open("/members", meAs("marina", "owner", BUILT_IN_ROLE_PERMISSIONS.owner), [MARINA]);
    expect(text()).toContain("Marina");
    expect(text()).not.toContain("Actions");
  });
});

describe("roles page", () => {
  const duplicate = () =>
    [...document.querySelectorAll("button")].some(({ textContent }) => textContent === "Duplicate");

  test("a member reads a system role without being told to duplicate it", async () => {
    await open("/members/roles?role=member", meAs("bia", "member", BUILT_IN_ROLE_PERMISSIONS.member));
    expect(text()).toContain("System role, fixed permissions.");
    expect(text()).not.toContain("Duplicate it to edit.");
    expect(duplicate()).toBe(false);
  });

  test("an admin duplicates what they hold, not the owner role", async () => {
    const admin = meAs("lia", "admin", BUILT_IN_ROLE_PERMISSIONS.admin);
    await open("/members/roles?role=member", admin);
    expect(text()).toContain("Duplicate it to edit.");
    expect(duplicate()).toBe(true);
    await act(async () => root.render(null));
    await open("/members/roles?role=owner", admin);
    expect(text()).not.toContain("Duplicate it to edit.");
    expect(duplicate()).toBe(false);
  });
});
