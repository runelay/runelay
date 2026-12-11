import { expect, test } from "bun:test";
import { isOAuthHandoff, isOpenLink, parseServerUrl, readConnectLink, URL_ERRORS } from "../server-url.js";

const link = (url) => `runelay://connect?url=${encodeURIComponent(url)}`;

test("server urls keep https and only allow plain http on local hosts", () => {
  expect(parseServerUrl(" https://acme.runelay.cloud/ ")).toEqual({ url: "https://acme.runelay.cloud" });
  expect(parseServerUrl("http://localhost:4312")).toEqual({ url: "http://localhost:4312" });
  expect(parseServerUrl("http://acme.runelay.cloud")).toEqual({ error: URL_ERRORS.insecureUrl });
  expect(parseServerUrl("https://user:pass@acme.runelay.cloud")).toEqual({ error: URL_ERRORS.invalidUrl });
  expect(parseServerUrl("not a url")).toEqual({ error: URL_ERRORS.invalidUrl });
});

test("connect links accept only https servers", () => {
  expect(readConnectLink(link("https://acme.runelay.cloud/"), "runelay")).toBe("https://acme.runelay.cloud");
  expect(readConnectLink(link("http://localhost:4312"), "runelay")).toBeNull();
  expect(readConnectLink(link("http://acme.runelay.cloud"), "runelay")).toBeNull();
  expect(readConnectLink(link("javascript:alert(1)"), "runelay")).toBeNull();
  expect(readConnectLink("runelay://connect", "runelay")).toBeNull();
  expect(readConnectLink(link(`https://acme.runelay.cloud/${"a".repeat(2048)}`), "runelay")).toBeNull();
});

test("connect links ignore other actions, schemes and garbage", () => {
  expect(readConnectLink("runelay://activate?key=abc", "runelay")).toBeNull();
  expect(readConnectLink(`other://connect?url=${encodeURIComponent("https://acme.runelay.cloud")}`, "runelay")).toBeNull();
  expect(readConnectLink(null, "runelay")).toBeNull();
  expect(readConnectLink("::", "runelay")).toBeNull();
});

test("open links only match the open action of the app scheme", () => {
  expect(isOpenLink("runelay://open", "runelay")).toBe(true);
  expect(isOpenLink("runelay://open/", "runelay")).toBe(true);
  expect(isOpenLink("runelay://connect?url=x", "runelay")).toBe(false);
  expect(isOpenLink("runelay-cloud://open", "runelay")).toBe(false);
  expect(isOpenLink("::", "runelay")).toBe(false);
});

test("oauth handoffs are recognized only on the active server origin", () => {
  const origin = "https://acme.runelay.cloud";
  expect(isOAuthHandoff(`${origin}/v1/oauth/desktop/abc`, origin)).toBe(true);
  expect(isOAuthHandoff(`${origin}/v1/sources/x/oauth`, origin)).toBe(false);
  expect(isOAuthHandoff("https://evil.example/v1/oauth/desktop/abc", origin)).toBe(false);
  expect(isOAuthHandoff(`${origin}/v1/oauth/desktop/abc`, null)).toBe(false);
  expect(isOAuthHandoff("not a url", origin)).toBe(false);
});
