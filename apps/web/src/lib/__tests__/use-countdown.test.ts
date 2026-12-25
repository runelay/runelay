import { expect, test } from "bun:test";
import { waitOf } from "../../modules/protection/stores/device-wait.store";
import { clockTime, secondsUntil } from "../use-countdown";

test("counts whole seconds down to zero", () => {
  expect(secondsUntil(12_000, 0)).toBe(12);
  expect(secondsUntil(12_000, 11_001)).toBe(1);
  expect(secondsUntil(12_000, 12_000)).toBe(0);
  expect(secondsUntil(12_000, 90_000)).toBe(0);
});

test("writes minutes and seconds", () => {
  expect(clockTime(872)).toBe("14:32");
  expect(clockTime(5)).toBe("0:05");
});

test("waits for what the app says, or 15 seconds on an older app", () => {
  expect(waitOf({ code: "denied", retryAfterMs: 9_000 })).toBe(9_000);
  expect(waitOf({ code: "denied", retryAfterMs: null })).toBe(0);
  expect(waitOf({ code: "denied" })).toBe(0);
  expect(waitOf({ code: "cooldown" })).toBe(15_000);
});
