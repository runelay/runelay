import { expect, test } from "bun:test";
import { isLoginUrl } from "../login-url";

test("accepts https and http on loopback", () => {
  for (const url of [
    "https://login.example/authorize?state=1",
    "http://localhost:4000/authorize",
    "http://auth.localhost/authorize",
    "http://127.0.0.1:4000/authorize",
    "http://[::1]:4000/authorize",
  ])
    expect(isLoginUrl(url)).toBe(true);
});

test("refuses every other address", () => {
  for (const url of [
    "http://login.example/authorize",
    "http://127.0.0.1.evil.example/authorize",
    "http://localhost.evil.example/authorize",
    "http://localhost@evil.example/authorize",
    "ms-settings:foo",
    "file:///etc/passwd",
    "blob:https://login.example/1",
    "javascript:alert(1)",
    "/authorize",
    "",
  ])
    expect(isLoginUrl(url)).toBe(false);
});
