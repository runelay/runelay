/// <reference types="bun" />
import { expect, test } from "bun:test";
import { formatCompactDate } from "@/lib/format";

const now = Date.parse("2027-01-02T12:00:00.000Z");

test("shows day and month for the last year, across the turn of the year", () => {
  const text = formatCompactDate("2026-11-14T12:00:00.000Z", now);
  expect(text).toContain("14");
  expect(text).not.toContain("2026");
});

test("shows month and year for older dates", () => {
  const text = formatCompactDate("2025-11-14T12:00:00.000Z", now);
  expect(text).toContain("2025");
  expect(text).not.toContain("14");
});
