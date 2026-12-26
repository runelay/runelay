/// <reference types="bun" />
import { expect, test } from "bun:test";
import type { CatalogConnectorView, CatalogPageView } from "@runelay/shared";
import { updateConnector } from "../catalog-pages";

const pageOf = (installed: boolean): CatalogPageView => ({
  sections: [
    {
      id: "dev",
      title: "dev",
      total: 2,
      items: [{ id: "a", installed } as CatalogConnectorView, { id: "b", installed: false } as CatalogConnectorView],
    },
  ],
  categories: [],
  total: 2,
  nextCursor: null,
});

test("marks a connector in the overview and in an expanded section", () => {
  const change = { installed: true };
  expect(updateConnector(pageOf(false), "a", change)).toEqual(pageOf(true));
  expect(updateConnector({ pages: [pageOf(false)], pageParams: [0] }, "a", change)).toEqual({
    pages: [pageOf(true)],
    pageParams: [0],
  });
});
