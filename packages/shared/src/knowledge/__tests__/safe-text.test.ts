import { expect, test } from "bun:test";
import { hidesText, holdsSecret, isSafeText } from "../safe-text";

test("finds credentials in the usual shapes and leaves plain text alone", () => {
  for (const text of [
    "password: hunter2",
    "API_KEY = abc",
    "Authorization: Basic abc",
    "use ghp_0123456789 to push",
    "-----BEGIN PRIVATE KEY-----",
    "sk-0123456789abcdefgh",
    "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl",
    "postgres://user:pass@host/db",
    "https://host/s/abc#def",
    "bell\u0007",
  ]) {
    expect([text, holdsSecret(text)]).toEqual([text, true]);
  }
  for (const text of [
    "Rotate the password every month",
    "Deploy on friday\nthen tell the team",
    "https://runelay.com/docs",
  ]) {
    expect([text, isSafeText(text)]).toEqual([text, true]);
  }
});

test("treats an e-mail as personal data, not as a credential", () => {
  expect(isSafeText("ask person@example.com")).toBe(false);
  expect(holdsSecret("ask person@example.com")).toBe(false);
  expect(isSafeText("mention @team in the issue")).toBe(true);
});

test("finds characters that hide text", () => {
  expect(hidesText("safe\u202Etext")).toBe(true);
  expect(hidesText("família 👨‍👩‍👧 ok")).toBe(false);
});
