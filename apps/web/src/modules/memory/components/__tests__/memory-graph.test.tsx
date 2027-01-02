/// <reference types="bun" />
import { afterAll, afterEach, expect, mock, test } from "bun:test";
import type { MemoryFolderView, MemoryGraphNodeView, MemoryGraphView } from "@runelay/shared";
import { act, useState } from "react";
import { click, openPanel, restoreGlobals, text, wait } from "@/modules/drafts/__tests__/panel-dom";

type NodeFilter = (node: MemoryGraphNodeView) => boolean;

const node = (slug: string, x: number): MemoryGraphNodeView & { x: number; y: number } => ({
  slug,
  name: slug,
  type: "project",
  pinned: false,
  folderId: null,
  degree: 0,
  x,
  y: 0,
});
const folder = (id: string, name: string, parentId: string | null = null): MemoryFolderView => ({
  id,
  name,
  parentId,
  color: "blue",
  image: null,
  memoryCount: 1,
  skillCount: 0,
  roleIds: null,
  position: 0,
});
const GRAPH: MemoryGraphView = {
  nodes: [
    { ...node("returns", 10), folderId: "f1" },
    { ...node("shifts", 20), folderId: "f2" },
  ],
  edges: [],
  folders: [folder("f1", "Logistics"), folder("f2", "Dispatch", "f1")],
};

let draw: (node: MemoryGraphNodeView, context: Partial<CanvasRenderingContext2D>) => void;
const opacityOf = (folderId: string | null) => {
  let alpha = 0;
  const context = {
    globalAlpha: 1,
    beginPath: () => undefined,
    arc: () => undefined,
    fill: () => {
      alpha = context.globalAlpha;
    },
  };
  draw({ ...node("sample", 0), folderId }, context);
  return alpha;
};

const centered: number[] = [];
const fitted: string[][] = [];
let stop = () => undefined;
const force = { strength: () => force, distanceMax: () => force, distance: () => force };
function FakeGraph() {
  const chain: object = new Proxy(
    {},
    {
      get: (_target, name) => {
        if (name === "d3Force") return () => force;
        if (name === "nodeCanvasObject")
          return (handler: typeof draw) => {
            draw = handler;
            return chain;
          };
        if (name === "width" || name === "height" || name === "zoom")
          return (...values: number[]) => (values.length > 0 ? chain : 1);
        if (name === "centerAt") return (x: number) => centered.push(x);
        if (name === "zoomToFit")
          return (_ms: number, _inset: number, keep: NodeFilter = () => true) =>
            fitted.push(GRAPH.nodes.filter(keep).map(({ slug }) => slug));
        if (name === "onEngineStop")
          return (handler: typeof stop) => {
            stop = handler;
            return chain;
          };
        return () => chain;
      },
    },
  );
  return chain;
}
mock.module("force-graph", () => ({ default: FakeGraph }));

const { MemoryGraph } = await import("../memory-graph");

let panel: Awaited<ReturnType<typeof openPanel>>;
afterEach(async () => {
  await panel.close();
  centered.length = 0;
  fitted.length = 0;
});
afterAll(() => {
  restoreGlobals();
  mock.restore();
});

function GraphPage({ query, initialFolder }: { query: string; initialFolder: string }) {
  const [selected, setSelected] = useState<string | undefined>(initialFolder);
  return (
    <MemoryGraph
      title="Memory"
      filter={{ query, folder: selected }}
      onQueryChange={() => undefined}
      onClearFolder={() => setSelected(undefined)}
      actions={<span>actions</span>}
    />
  );
}

const show = async (query: string, slugs: string[], total = slugs.length, initialFolder = "f1") => {
  panel = await openPanel(
    () => <GraphPage query={query} initialFolder={initialFolder} />,
    () => undefined,
    (path) =>
      path === "/memories/graph"
        ? GRAPH
        : { items: slugs.map((slug) => ({ slug })), total, nextCursor: total > slugs.length ? 30 : null },
  );
  await wait(20);
  await act(() => stop());
};

test("highlights what the server found by content, with the same filter as the list", async () => {
  await show("shipping", ["shifts"]);
  expect(panel.requests).toContain("GET /memories?query=shipping&folder=f1&cursor=0&limit=30");
  expect(centered.at(-1)).toBe(20);
  expect(fitted).toEqual([]);
  expect(text()).toContain("1 memory highlighted by name, description or content");
});

test("frames every result and says when part of them is missing", async () => {
  await show("a", ["returns", "shifts"], 45);
  expect(fitted.at(-1)).toEqual(["returns", "shifts"]);
  expect(text()).toContain("2 of 45 results highlighted.");
});

test("says when nothing was found and shows the whole graph", async () => {
  await show("nope", []);
  expect(fitted.at(-1)).toEqual(["returns", "shifts"]);
  expect(text()).toContain("No results in name, description or content");
});

test("does not search without a term", async () => {
  await show("", []);
  expect(panel.requests.filter((request) => request.includes("cursor"))).toEqual([]);
  expect(text()).not.toContain("No results");
});

test("highlights the sidebar folder and its children without drawing a second folder list", async () => {
  await show("", []);
  const engine = stop;
  expect(text()).toContain("Logistics");
  expect(text()).not.toContain("Dispatch");
  expect(opacityOf("f1")).toBe(1);
  expect(opacityOf("f2")).toBe(1);
  expect(opacityOf(null)).toBeLessThan(1);
  await click("Clear highlight for Logistics");
  expect(text()).not.toContain("Logistics");
  expect(opacityOf(null)).toBe(1);
  expect(stop).toBe(engine);
  expect(fitted).toHaveLength(1);
});

test("highlights only unfiled memories when the sidebar requests them", async () => {
  await show("", [], 0, "none");
  expect(text()).toContain("Unfiled");
  expect(opacityOf("f1")).toBeLessThan(1);
  expect(opacityOf(null)).toBe(1);
});

test("ignores a stale folder instead of dimming every memory", async () => {
  await show("", [], 0, "removed");
  expect(opacityOf("f1")).toBe(1);
  expect(opacityOf(null)).toBe(1);
});
