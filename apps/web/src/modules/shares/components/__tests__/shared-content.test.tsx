/// <reference types="bun" />
import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test";
import { act, type ReactNode } from "react";
import { button, click, openPanel, restoreGlobals } from "@/modules/drafts/__tests__/panel-dom";

let resize: (height: number) => void = () => undefined;
const originalObserver = globalThis.ResizeObserver;

class FakeResizeObserver {
  constructor(callback: ResizeObserverCallback) {
    resize = (height) => callback([{ contentRect: { height } } as ResizeObserverEntry], this);
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

const { Clamped } = await import("../clamped");
const { SharedFiles } = await import("../shared-files");
const { ShareStage } = await import("../share-stage");

const files = (count: number) => Array.from({ length: count }, (_, index) => ({ path: `f${index}.md`, content: "x" }));

const rows = () => document.querySelectorAll("section li").length;
const buttons = () => document.querySelectorAll("button").length;
const expanded = (label: string) => button(label).getAttribute("aria-expanded");

let panel: Awaited<ReturnType<typeof openPanel>>;
let scrolled: number[];

const open = async (page: () => ReactNode) => {
  panel = await openPanel(
    page,
    () => undefined,
    () => [],
  );
};

const moveButton = (label: string, tops: number[]) => {
  button(label).getBoundingClientRect = () => ({ top: tops.shift() ?? 0 }) as DOMRect;
};

beforeEach(() => {
  scrolled = [];
  globalThis.ResizeObserver = FakeResizeObserver;
  window.scrollBy = ((options: ScrollToOptions) => void scrolled.push(options.top ?? 0)) as typeof window.scrollBy;
});

afterEach(async () => {
  await panel.close();
  globalThis.ResizeObserver = originalObserver;
});

afterAll(restoreGlobals);

describe("long text", () => {
  test("opens and closes, keeping the button where it was", async () => {
    await open(() => (
      <Clamped>
        <p>long</p>
      </Clamped>
    ));
    act(() => resize(2000));
    const box = document.getElementById(button("Show all").getAttribute("aria-controls") ?? "");
    expect(expanded("Show all")).toBe("false");
    expect(box?.style.maxHeight).toBe("440px");
    await click("Show all");
    expect(expanded("Show less")).toBe("true");
    expect(box?.style.maxHeight).toBe("");
    expect(scrolled).toEqual([]);
    moveButton("Show less", [500, -1060]);
    await click("Show less");
    expect(expanded("Show all")).toBe("false");
    expect(box?.style.maxHeight).toBe("440px");
    expect(scrolled).toEqual([-1560]);
  });

  test("text within the limit has no button", async () => {
    await open(() => (
      <Clamped>
        <p>short</p>
      </Clamped>
    ));
    act(() => resize(520));
    expect(buttons()).toBe(0);
    act(() => resize(521));
    expect(buttons()).toBe(1);
  });
});

describe("shared files", () => {
  test("shows all the files and goes back to the first ones", async () => {
    await open(() => <SharedFiles files={files(10)} hidden={[]} className="" />);
    expect(rows()).toBe(8);
    expect(expanded("See all 10 files")).toBe("false");
    await click("See all 10 files");
    expect(rows()).toBe(10);
    expect(expanded("Show less")).toBe("true");
    moveButton("Show less", [700, 600]);
    await click("Show less");
    expect(rows()).toBe(8);
    expect(scrolled).toEqual([-100]);
  });

  test("a list one file over the limit is shown whole", async () => {
    await open(() => <SharedFiles files={files(9)} hidden={[]} className="" />);
    expect(rows()).toBe(9);
    expect(buttons()).toBe(9);
  });
});

test("the footer opens the public pages in a new tab", async () => {
  await open(() => <ShareStage color="gray">content</ShareStage>);
  const links = [...document.querySelectorAll<HTMLAnchorElement>("footer a")];
  expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
    ["Terms", "https://runelay.com/terms/"],
    ["Privacy", "https://runelay.com/privacy/"],
    ["Docs", "https://docs.runelay.com"],
    ["Download", "https://runelay.com/download/"],
  ]);
  for (const link of links) {
    expect(link.target).toBe("_blank");
    expect(link.rel).toBe("noopener noreferrer");
  }
  expect(document.querySelector("footer")?.textContent).toContain("© runelay");
  expect(document.querySelector("main")?.textContent).toBe("content");
});
