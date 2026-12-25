/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { CatalogConnectorView, CatalogPageView } from "@runelay/shared";
import { mergeSections, nextSectionStart, previewSections } from "../catalog-pages";

const itemsOf = (...ids: string[]) => ids.map((id) => ({ id }) as CatalogConnectorView);

const pageOf = (total: number, ...sections: [string, number, string[]][]): CatalogPageView => ({
  sections: sections.map(([id, size, ids]) => ({ id, title: id, total: size, items: itemsOf(...ids) })),
  categories: [],
  total,
  nextCursor: null,
});

describe("catalog pages", () => {
  test("walks from one section start to the next and stops at the end", () => {
    const first = pageOf(12, ["popular", 2, ["a", "b"]], ["dev", 10, ["c"]]);
    expect(nextSectionStart(first, 0)).toBe(2);
    expect(nextSectionStart(pageOf(12, ["dev", 10, ["c", "d"]]), 2)).toBeNull();
    expect(nextSectionStart(pageOf(0), 0)).toBeNull();
    expect(previewSections([first]).map(({ id }) => id)).toEqual(["popular"]);
  });

  test("joins a section that continues on the next page", () => {
    const merged = mergeSections([
      pageOf(4, ["popular", 1, ["a"]], ["dev", 3, ["b"]]),
      pageOf(4, ["dev", 3, ["c", "d"]]),
    ]);
    expect(merged.map(({ id, items }) => [id, items.map((item) => item.id)])).toEqual([
      ["popular", ["a"]],
      ["dev", ["b", "c", "d"]],
    ]);
  });
});
