import { expect, test } from "bun:test";
import { isSnoozed, snoozeDate } from "../invite-snooze";

const NOW = Date.parse("2026-12-25T15:00:00Z");

test("stores only a date", () => {
  expect(snoozeDate(NOW)).toBe("2026-12-25");
});

test("hides the invitation for seven days", () => {
  expect(isSnoozed("2026-12-25", NOW)).toBe(true);
  expect(isSnoozed("2026-12-19", NOW)).toBe(true);
  expect(isSnoozed("2026-12-18", NOW)).toBe(false);
});

test("shows the invitation when nothing useful is stored", () => {
  expect(isSnoozed(null, NOW)).toBe(false);
  expect(isSnoozed("soon", NOW)).toBe(false);
  expect(isSnoozed("2027-01-10", NOW)).toBe(false);
});
