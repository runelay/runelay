/// <reference types="bun" />
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Window } from "happy-dom";
import { act, type ReactNode } from "react";

type Answer = (path: string, method: string, body: unknown) => unknown;

const dom = new Window({ url: "https://panel.example/" });
dom.localStorage.setItem("runelay-sound", "off");
const state: { answer: Answer; requests: string[] } = { answer: () => null, requests: [] };

const fakeFetch = async (url: string, init?: RequestInit) => {
  const path = url.replace("/v1", "");
  const method = init?.method ?? "GET";
  state.requests.push(`${method} ${path}`);
  const body: unknown = typeof init?.body === "string" ? JSON.parse(init.body) : null;
  const data = await state.answer(path, method, body);
  return data instanceof Response ? data : Response.json({ data, error: null });
};

const values: Record<string, unknown> = {
  window: dom,
  document: dom.document,
  navigator: { language: "en", userAgent: "" },
  localStorage: dom.localStorage,
  sessionStorage: dom.sessionStorage,
  getComputedStyle: dom.getComputedStyle.bind(dom),
  requestAnimationFrame: dom.requestAnimationFrame.bind(dom),
  cancelAnimationFrame: dom.cancelAnimationFrame.bind(dom),
  Node: dom.Node,
  Element: dom.Element,
  HTMLElement: dom.HTMLElement,
  HTMLFormElement: dom.HTMLFormElement,
  HTMLInputElement: dom.HTMLInputElement,
  NodeFilter: dom.NodeFilter,
  MutationObserver: dom.MutationObserver,
  ResizeObserver: dom.ResizeObserver,
  CustomEvent: dom.CustomEvent,
  Event: dom.Event,
  EventTarget: dom.EventTarget,
  scrollTo: () => undefined,
  IS_REACT_ACT_ENVIRONMENT: true,
  fetch: fakeFetch,
};
const originals = Object.keys(values).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
for (const [key, value] of Object.entries(values))
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });

const loadPanel = async () => {
  const { loadDictionary } = await import("@/lib/i18n/dictionary");
  await loadDictionary("en");
  const { setLocale } = await import("@/lib/i18n");
  await setLocale("en");
  const { createRoot } = await import("react-dom/client");
  return { createRoot, ...(await import("@tanstack/react-router")) };
};

export const restoreGlobals = () => {
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    if (!descriptor) Reflect.deleteProperty(globalThis, key);
  }
};

export const wait = (ms = 5) => act(() => Bun.sleep(ms));

export const text = () => document.body.textContent ?? "";

export const button = (label: string) => {
  const nodes = [...document.querySelectorAll<HTMLButtonElement>("button")];
  const labelOf = (node: HTMLButtonElement) =>
    node.getAttribute("aria-label") ?? (node.querySelector('[data-slot="button-content"]') ?? node).textContent;
  const found = nodes.findLast((node) => labelOf(node)?.trim() === label);
  if (!found) throw new Error(`button not rendered: ${label}`);
  return found;
};

export const click = async (label: string) => {
  await act(() => button(label).click());
  await wait();
};

export const pickOption = async (menu: string, option: string) => {
  await act(() => {
    button(menu).dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
    );
  });
  await wait(20);
  const item = [...document.querySelectorAll<HTMLElement>('[role^="menuitem"]')].find(
    (node) => node.textContent?.trim() === option,
  );
  if (!item) throw new Error(`option not rendered: ${option}`);
  await act(() => item.click());
  await wait(400);
};

export const type = (field: HTMLInputElement | HTMLTextAreaElement | null, value: string) =>
  act(() => {
    if (!field) throw new Error("field not rendered");
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")?.set?.call(field, value);
    field.dispatchEvent(new window.Event("input", { bubbles: true }));
  });

export const submitForm = async () => {
  await act(() => {
    document.querySelector("form")?.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  });
  await wait();
};

export const stored = () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]);

export const blocksUnload = () => {
  const event = new window.Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

export const openPanel = async (
  page: () => ReactNode,
  seed: (client: QueryClient) => void,
  answer: Answer,
  additionalPages: string[] = [],
  layout?: () => ReactNode,
) => {
  const { createMemoryHistory, createRootRoute, createRoot, createRoute, createRouter, RouterProvider } =
    await loadPanel();
  state.answer = answer;
  state.requests = [];
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
  seed(client);
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  const rootRoute = createRootRoute({ component: layout });
  const paths = ["/", "/away", "/login", "/overview", "/memory", "/memory/$slug", "/settings/security"] as const;
  const routeTree = rootRoute.addChildren(
    [...paths, ...additionalPages].map((path) =>
      createRoute({
        getParentRoute: () => rootRoute,
        path,
        component: path === "/" || additionalPages.includes(path) ? page : () => <p>at {path}</p>,
      }),
    ),
  );
  const history = createMemoryHistory({ initialEntries: ["/"] });
  const router = createRouter({ routeTree, history });
  const root = createRoot(host);
  await act(() =>
    root.render(
      <QueryClientProvider client={client}>
        <RouterProvider<typeof router> router={router} />
      </QueryClientProvider>,
    ),
  );
  await wait(20);
  return {
    client,
    requests: state.requests,
    path: () => router.state.location.pathname,
    go: async (path: string) => {
      await act(() => history.push(path));
      await wait(20);
    },
    back: async () => {
      await act(() => history.back());
      await wait(20);
    },
    close: async () => {
      await act(() => root.unmount());
      client.clear();
    },
  };
};
