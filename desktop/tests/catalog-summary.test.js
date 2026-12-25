import { expect, test } from "bun:test";
import { CATALOG_ICONS, catalogSummary } from "../catalog-summary.js";

const items = (count, patch) => Array.from({ length: count }, (_, index) => ({ name: `c${index}`, icon: `i${index}`, installed: false, ...patch }));
const iconOf = (icon) => icon;

test("a paged catalog counts everything the server has, not the items of one page", () => {
  const summary = catalogSummary({ total: 812, nextCursor: 12, sections: [{ total: 812, items: items(12) }] }, iconOf);
  expect([summary.available, summary.icons.length]).toEqual([812, CATALOG_ICONS]);
  expect(catalogSummary({ total: 0, nextCursor: null, sections: [] }, iconOf)).toEqual({ available: 0, icons: [] });
});

test("an older server without a total counts what is not installed yet", () => {
  const sections = [{ items: items(60) }, { items: items(2, { installed: true }) }, {}];
  expect(catalogSummary({ sections }, iconOf).available).toBe(60);
  expect(catalogSummary({ total: "812", sections }, iconOf).available).toBe(60);
  expect(catalogSummary(null, iconOf)).toBe(null);
});
