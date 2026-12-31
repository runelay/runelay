/// <reference types="bun" />
import { afterAll, afterEach, beforeEach, expect, test } from "bun:test";
import { type MeView, organizationCode, type OrganizationView } from "@runelay/shared";
import { environmentManager, focusManager, QueryClientProvider, useQuery } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { Window } from "happy-dom";
import { act } from "react";
import type { Root } from "react-dom/client";
import { avatarGradient } from "@/lib/avatar-gradient";

const dom = new Window({ url: "http://runelay.test/overview" });
let requested: string[] = [];
let answer: (path: string) => unknown = () => null;
const fakeFetch = async (url: string) => {
  requested.push(url.replace("/v1", ""));
  const data = await answer(url.replace("/v1", ""));
  return Response.json(
    data ? { data, error: null } : { data: null, error: { code: "INTERNAL", status: 500, message: "offline" } },
  );
};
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
const { queryClient } = await import("@/lib/query-client");
const { useToasts } = await import("@/lib/toast");
const { meQuery } = await import("@/modules/auth/api/session.api");
const { OrganizationSwitcher } = await import("../organization-switcher");

const own: OrganizationView = {
  id: "0b8e6a52-94c1-4f3a-8d10-7f00c1a2b3c4",
  name: "Pessoal",
  slug: "bia",
  logo: null,
  role: "owner",
  roleName: "Dono",
};
const team: OrganizationView = { ...own, id: "5d2f9c10-11aa-4c7e-9b02-31e8d4f5a6b7", slug: "marina", role: "member" };
const custom: OrganizationView = { ...team, role: "role_9f8e7d", roleName: "Logística" };

const meWith = (active: OrganizationView, organizations = [own, team]): MeView => ({
  user: { id: "u1", name: "Bia", email: "bia@runelay.test", image: null },
  organization: { ...active, permissions: [] },
  organizations,
});

let root: Root;

const Page = () => {
  const { data } = useQuery(meQuery);
  const toasts = useToasts();
  return (
    <>
      {data && <OrganizationSwitcher me={data} />}
      <output>{toasts.map(({ message }) => message).join()}</output>
    </>
  );
};

const settle = () => act(() => Bun.sleep(5));

const show = async (me: MeView) => {
  queryClient.setQueryData(meQuery.queryKey, me);
  const rootRoute = createRootRoute({ component: Page });
  const overview = createRoute({ getParentRoute: () => rootRoute, path: "/overview" });
  const router = createRouter({
    routeTree: rootRoute.addChildren([overview]),
    history: createMemoryHistory({ initialEntries: ["/overview"] }),
  });
  await router.load();
  await act(async () =>
    root.render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  );
  await settle();
};

const trigger = () => {
  const node = document.querySelector<HTMLButtonElement>("button[aria-haspopup]");
  if (!node) throw new Error("switcher not rendered");
  return node;
};
const options = () =>
  [...document.querySelectorAll<HTMLButtonElement>("[data-radix-popper-content-wrapper] button")].slice(0, 2);
const click = async (node: HTMLElement | undefined) => {
  await act(async () => node?.click());
  await settle();
};
const asked = () => requested.filter((path) => path === "/me").length;

beforeEach(() => {
  environmentManager.setIsServer(() => false);
  requested = [];
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  queryClient.clear();
  focusManager.setFocused(undefined);
});

afterAll(() => {
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

test("tells two organizations with the same name apart by code, color and role", async () => {
  answer = () => meWith(team);
  await show(meWith(team));
  expect(trigger().textContent).toBe("PPessoalF5A6B7 · Member");
  await click(trigger());
  expect(options().map(({ textContent }) => textContent)).toEqual([
    "PPessoalA2B3C4 · Owner",
    "PPessoalF5A6B7 · Member",
  ]);
  const [ownColor, teamColor] = options().map((option) => option.querySelector("span[aria-hidden]")?.className);
  expect(ownColor).toContain(avatarGradient(organizationCode(own.id)));
  expect(teamColor).toContain(avatarGradient(organizationCode(team.id)));
});

test("shows the name of a custom role and never its id", async () => {
  answer = () => meWith(custom);
  await show(meWith(custom));
  expect(trigger().textContent).toBe("PPessoalF5A6B7 · Logística");
  const { roleName: _dropped, ...unnamed } = custom;
  await act(async () => queryClient.setQueryData(meQuery.queryKey, meWith(unnamed)));
  await settle();
  expect(trigger().textContent).toBe("PPessoalF5A6B7");
});

test("a rename made by someone else arrives when the menu opens and on focus", async () => {
  await show(meWith(team));
  answer = () => meWith({ ...team, name: "Oficina" }, [own, { ...team, name: "Oficina" }]);
  await click(trigger());
  expect(asked()).toBe(1);
  expect(trigger().textContent).toContain("Oficina");
  expect(options()[1]?.textContent).toContain("Oficina");

  answer = () => meWith({ ...team, name: "Oficina Horizonte" });
  await act(async () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  await settle();
  expect(asked()).toBe(2);
  expect(trigger().textContent).toContain("Oficina Horizonte");
});

test("a switch in progress is not undone by a refresh, and says where the person landed", async () => {
  const switched = Promise.withResolvers<MeView>();
  answer = (path) => (path === "/organizations/active" ? switched.promise : meWith(own));
  await show(meWith(own));
  await click(trigger());
  requested = [];
  await click(options()[1]);
  expect(trigger().textContent).toContain("F5A6B7");
  await act(async () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  await settle();
  expect(asked()).toBe(0);
  expect(trigger().textContent).toContain("F5A6B7");

  switched.resolve(meWith(team));
  await settle();
  await settle();
  expect(document.querySelector("output")?.textContent).toBe("Now in Pessoal (F5A6B7 · Member).");
});

test("a switch the server refuses goes back to the previous organization", async () => {
  answer = (path) => (path === "/organizations/active" ? null : meWith(own));
  await show(meWith(own));
  await click(trigger());
  await click(options()[1]);
  expect(trigger().textContent).toContain("A2B3C4 · Owner");
});
