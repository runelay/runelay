/// <reference types="bun" />
import { afterAll, afterEach, beforeEach, expect, test } from "bun:test";
import type { MemoryFolderView } from "@runelay/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Window } from "happy-dom";
import { act } from "react";
import type { Root } from "react-dom/client";

const folderOf = (id: string, name: string, parentId: string | null = null): MemoryFolderView => ({
  id,
  name,
  parentId,
  color: "blue",
  image: null,
  position: 0,
  memoryCount: 0,
  skillCount: 0,
  roleIds: null,
});
const folders = [folderOf("grok", "Grok"), folderOf("boss", "Boss", "grok"), folderOf("docs", "Docs")];

const dom = new Window({ url: "https://panel.example/memory" });
dom.localStorage.setItem("runelay-sound", "off");
let requested: string[] = [];
const fakeFetch = async (url: string) => {
  const path = url.replace("/v1", "");
  requested.push(path);
  const query = new URL(path, "https://panel.example").searchParams.get("query") ?? "";
  return Response.json({ data: folders.filter(({ name }) => name.toLowerCase().includes(query)), error: null });
};

const values: Record<string, unknown> = {
  window: dom,
  document: dom.document,
  navigator: { language: "en", userAgent: "" },
  localStorage: dom.localStorage,
  getComputedStyle: dom.getComputedStyle.bind(dom),
  requestAnimationFrame: dom.requestAnimationFrame.bind(dom),
  cancelAnimationFrame: dom.cancelAnimationFrame.bind(dom),
  Node: dom.Node,
  Element: dom.Element,
  HTMLElement: dom.HTMLElement,
  NodeFilter: dom.NodeFilter,
  MutationObserver: dom.MutationObserver,
  CustomEvent: dom.CustomEvent,
  Event: dom.Event,
  EventTarget: dom.EventTarget,
  IS_REACT_ACT_ENVIRONMENT: true,
  fetch: fakeFetch,
};
const originals = Object.keys(values).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
for (const [key, value] of Object.entries(values))
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });

const { createRoot } = await import("react-dom/client");
const { loadDictionary } = await import("@/lib/i18n/dictionary");
await loadDictionary("en");
const { setLocale } = await import("@/lib/i18n");
await setLocale("en");
const { MemoryFolderPanel } = await import("../memory-folder-panel");

let client: QueryClient;
let root: Root;
let picked: (string | null)[];

const labels = () => [...document.querySelectorAll('[role="option"]')].map((option) => option.textContent);
const click = (selector: string) => act(() => document.querySelector<HTMLElement>(selector)?.click());
const show = (selected: string | null) =>
  act(() =>
    root.render(
      <QueryClientProvider client={client}>
        <MemoryFolderPanel folders={folders} selected={selected} noneLabel="None" onPick={(id) => picked.push(id)} />
      </QueryClientProvider>,
    ),
  );

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  requested = [];
  picked = [];
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(() => root.unmount());
  client.clear();
});

afterAll(() => {
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    if (!descriptor) Reflect.deleteProperty(globalThis, key);
  }
});

test("keeps subfolders collapsed until their folder is opened", async () => {
  await show(null);
  expect(labels()).toEqual(["None", "Grok", "Docs"]);
  await click("[aria-expanded=false]");
  expect(labels()).toEqual(["None", "Grok", "Boss", "Docs"]);
});

test("opens on the branch of the chosen subfolder", async () => {
  await show("boss");
  expect(labels()).toEqual(["None", "Grok", "Boss", "Docs"]);
});

test("searches the server and finds a collapsed subfolder", async () => {
  await show(null);
  const input = document.querySelector<HTMLInputElement>('[role="combobox"]');
  if (!input) throw new Error("search not rendered");
  await act(() => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set?.call(input, "boss");
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  await act(() => Bun.sleep(330));
  await act(() => Bun.sleep(10));
  expect(requested).toEqual(["/memory-folders?query=boss"]);
  expect(labels()).toEqual(["BossGrok"]);
  await act(() => {
    input.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  });
  expect(picked).toEqual(["boss"]);
});
