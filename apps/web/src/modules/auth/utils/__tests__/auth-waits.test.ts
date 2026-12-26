/// <reference types="bun" />
import { expect, test } from "bun:test";
import { activeAuthWait, addAuthWait } from "../auth-waits";

test("a network wait holds only the mode that was refused", () => {
  const waits = addAuthWait({}, { mode: "signup", email: "ana@runelay.test", code: "RATE_LIMITED", until: 500 });
  expect(activeAuthWait(waits, { mode: "signup", email: "bia@runelay.test" })).toEqual({
    scope: "network",
    until: 500,
  });
  expect(activeAuthWait(waits, { mode: "signin", email: "ana@runelay.test" }).until).toBe(0);
});

test("an account wait holds only that account, however it is typed", () => {
  const waits = addAuthWait({}, { mode: "signin", email: "Ana@runelay.test ", code: "LOGIN_LOCKED", until: 500 });
  expect(activeAuthWait(waits, { mode: "signin", email: "ana@runelay.test" })).toEqual({
    scope: "account",
    until: 500,
  });
  expect(activeAuthWait(waits, { mode: "signin", email: "bia@runelay.test" }).until).toBe(0);
  expect(activeAuthWait(waits, { mode: "signup", email: "ana@runelay.test" }).until).toBe(0);
});

test("the longest wait wins", () => {
  const email = "ana@runelay.test";
  const locked = addAuthWait({}, { mode: "signin", email, code: "LOGIN_LOCKED", until: 500 });
  const both = addAuthWait(locked, { mode: "signin", email, code: "RATE_LIMITED", until: 900 });
  expect(activeAuthWait(both, { mode: "signin", email })).toEqual({ scope: "network", until: 900 });
});
