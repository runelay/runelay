import { afterAll, afterEach, beforeEach, expect, test } from "bun:test";
import { workspaceServers } from "@runelay/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Window } from "happy-dom";
import { act, useState } from "react";
import type { Root } from "react-dom/client";
import type { SourceDraft } from "@/modules/sources/schemas/source-draft.schema";
import { emptyDraft } from "@/modules/sources/utils/source-draft";

const dom = new Window({ url: "https://panel.example/connectors" });
const values: Record<string, unknown> = {
  window: dom,
  document: dom.document,
  navigator: dom.navigator,
  localStorage: dom.localStorage,
  Element: dom.Element,
  HTMLElement: dom.HTMLElement,
  HTMLFormElement: dom.HTMLFormElement,
  HTMLButtonElement: dom.HTMLButtonElement,
  HTMLInputElement: dom.HTMLInputElement,
  MouseEvent: dom.MouseEvent,
  MutationObserver: dom.MutationObserver,
  SVGElement: dom.SVGElement,
  ResizeObserver: dom.ResizeObserver,
  Event: dom.Event,
  CustomEvent: dom.CustomEvent,
  Node: dom.Node,
  getComputedStyle: dom.getComputedStyle.bind(dom),
  requestAnimationFrame: dom.requestAnimationFrame.bind(dom),
  cancelAnimationFrame: dom.cancelAnimationFrame.bind(dom),
  IS_REACT_ACT_ENVIRONMENT: true,
};
const originals = Object.keys(values).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
for (const [key, value] of Object.entries(values))
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
dom.localStorage.setItem("runelay-sound", "off");
const { loadDictionary } = await import("@/lib/i18n/dictionary");
await loadDictionary("en");
const { setLocale } = await import("@/lib/i18n");
await setLocale("en");
const { SourceConfigFields } = await import("../source-config-fields");
const { createRoot } = await import("react-dom/client");
let root: Root;
let queries: QueryClient;

function Editor({ initial }: { initial: SourceDraft }) {
  const [draft, setDraft] = useState(initial);
  return (
    <form>
      <SourceConfigFields draft={draft} onChange={setDraft} />
    </form>
  );
}
const render = async (draft: SourceDraft) =>
  act(async () => {
    root.render(
      <QueryClientProvider client={queries}>
        <Editor key={draft.url} initial={draft} />
      </QueryClientProvider>,
    );
  });
beforeEach(() => {
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  root = createRoot(host);
  queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(async () => {
  await act(async () => root.unmount());
  queries.clear();
});
afterAll(() => {
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

test("the login switch toggles the MCP form even before discovery", async () => {
  await render(emptyDraft());
  const toggle = document.querySelector<HTMLButtonElement>('button[role="switch"]');
  if (!toggle) throw new Error("Missing OAuth switch");
  expect(toggle.getAttribute("aria-checked")).toBe("false");
  await act(async () => toggle.click());
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  expect(document.body.textContent).toContain("sign-in button");
  await act(async () => toggle.click());
  expect(toggle.getAttribute("aria-checked")).toBe("false");
});

test("each Workspace server shows its own API, callback and required Web credentials without discovery", async () => {
  expect(workspaceServers).toHaveLength(9);
  for (const { label, value } of workspaceServers) {
    await render({ ...emptyDraft(), url: value });
    expect(document.querySelector('button[aria-label="Google Workspace MCP"]')?.textContent).toContain(label);
    expect(document.body.textContent).toContain(new URL(value).hostname);
    expect(document.body.textContent).toContain("https://panel.example/v1/oauth/callback");
    expect(document.querySelector<HTMLInputElement>('input[type="password"]')?.required).toBe(true);
    expect(document.querySelector('button[role="switch"]')).toBeNull();
  }
  expect(queries.isFetching()).toBe(0);
});
