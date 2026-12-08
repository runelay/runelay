import { expect, test } from "bun:test";
import { parseServerUrl, readConnectLink, URL_ERRORS } from "../server-url.js";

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
