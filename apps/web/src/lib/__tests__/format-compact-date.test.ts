/// <reference types="bun" />
import { afterAll, expect, test } from "bun:test";

const globals = { navigator: { language: "en" }, document: { documentElement: { lang: "" } } };
const originals = Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
for (const [key, value] of Object.entries(globals)) {
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
}

const { formatCompactDate } = await import("@/lib/format");

afterAll(() => {
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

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
