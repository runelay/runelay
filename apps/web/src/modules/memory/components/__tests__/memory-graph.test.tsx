/// <reference types="bun" />
import { afterAll, afterEach, expect, mock, test } from "bun:test";
import type { MemoryGraphNodeView, MemoryGraphView } from "@runelay/shared";
import { act } from "react";
import { openPanel, restoreGlobals, text, wait } from "@/modules/drafts/__tests__/panel-dom";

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
const GRAPH: MemoryGraphView = { nodes: [node("returns", 10), node("shifts", 20)], edges: [], folders: [] };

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

const show = async (query: string, slugs: string[], total = slugs.length) => {
  panel = await openPanel(
    () => (
      <MemoryGraph
        title="Memory"
        filter={{ query, folder: "f1" }}
        onQueryChange={() => undefined}
        actions={<span>actions</span>}
      />
    ),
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
