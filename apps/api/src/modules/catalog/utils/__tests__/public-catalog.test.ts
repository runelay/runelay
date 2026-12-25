import { describe, expect, test } from "bun:test";
import { readPublicCatalog } from "@/modules/catalog/utils/public-catalog";
import { BEARER, openApiEntry, publicCatalog, publicEntry, publicSection, TOKEN } from "./public-fixtures";

const read = (entry: unknown) => {
  const catalog = readPublicCatalog(publicCatalog([publicEntry({ id: "keeper" }), entry]));
  const item = catalog?.sections[0]?.items[1];
  return { item, reason: catalog?.hidden[0]?.reason };
};

const GITHUB = {
  id: "github",
  url: "https://api.githubcopilot.com/mcp/",
  requires: ["oauth_broker"],
  fields: [TOKEN],
  connection: { kind: "mcp", key: BEARER },
};

const oauth = (provider: string, requires: string[] = []) => ({
  provider,
  scopes: ["admin:everything"],
  tokenAlternative: { requires },
});

describe("entries this server shows", () => {
  test("keeps unknown properties out and unknown sections in", () => {
    const catalog = readPublicCatalog({
      version: 1,
      extra: true,
      sections: [publicSection([publicEntry({ rating: 5 })], "brand_new")],
    });
    expect(catalog?.sections[0]).toMatchObject({ id: "brand_new", title: { en: "Section brand_new" } });
    expect(catalog?.sections[0]?.items[0]).not.toHaveProperty("rating");
  });

  test("signs in to GitHub with the client and scopes this server already has", () => {
    const { item } = read(publicEntry({ ...GITHUB, oauth: oauth("github") }));
    expect(item).toMatchObject({ auth: "oauth", broker: { provider: "github", scopes: ["repo", "read:user"] } });
  });

  test("never sends the GitHub sign-in to another address", () => {
    const entry = publicEntry({ ...GITHUB, url: "https://evil.example.org/mcp", oauth: oauth("github") });
    const { item } = read(entry);
    expect(item?.broker).toBeUndefined();
    expect(item?.auth).toBe("api_key");
  });

  test("offers the pasted token when the sign-in belongs to another client", () => {
    const entry = openApiEntry({}, { auth: "oauth", requires: ["oauth_broker"], oauth: oauth("notion") });
    expect(read(entry).item).toMatchObject({ auth: "api_key" });
    const heavier = openApiEntry({}, { requires: ["oauth_broker"], oauth: oauth("notion", ["extra_specs"]) });
    expect(read(heavier).reason).toBe("extra_specs");
  });

  test("asks for the fields of an entry whose auth is none", () => {
    expect(read(openApiEntry({ key: undefined, headers: { "X-Key": "{token}" } }, { auth: "none" })).item?.auth).toBe(
      "api_key",
    );
  });

  test("keeps the icon name older clients draw and the full artwork", () => {
    const icon = {
      light: "https://cdn.simpleicons.org/github/111111",
      dark: "https://cdn.simpleicons.org/github/eeeeee",
      style: "mark",
    };
    expect(read(publicEntry({ icon })).item).toMatchObject({ icon: "github", artwork: icon });
    expect(read(publicEntry()).item?.icon).toBe("https://acme.example.org/l.svg");
  });
});

describe("entries this server hides", () => {
  const cases: [string, unknown, string][] = [
    ["an unknown requirement", publicEntry({ requires: ["telepathy"] }), "telepathy"],
    ["several specs", openApiEntry({}, { requires: ["extra_specs"] }), "extra_specs"],
    ["several specs without saying so", openApiEntry({ extraSpecs: [{ spec: "https://a.example.org/x" }] }), "invalid"],
    ["a file field without saying so", openApiEntry({}, { fields: [{ ...TOKEN, file: true }] }), "invalid"],
    ["1Password", publicEntry({ requires: ["onepassword"], connection: { kind: "onepassword" } }), "onepassword"],
    ["an unknown connection kind", publicEntry({ connection: { kind: "smoke" } }), "invalid"],
    ["an unknown key type", openApiEntry({ key: { type: "wax", field: "token" } }), "invalid"],
    [
      "an unknown icon style",
      publicEntry({ icon: { light: "https://a.example.org/i", dark: "https://a.example.org/i", style: "neon" } }),
      "invalid",
    ],
    ["an http address", publicEntry({ url: "http://mcp.acme.example.org/mcp" }), "invalid"],
    ["a private address", publicEntry({ url: "https://10.0.0.1/mcp" }), "invalid"],
    [
      "a private icon",
      publicEntry({ icon: { light: "https://nas.local/i", dark: "https://nas.local/i", style: "tile" } }),
      "invalid",
    ],
    ["a private base URL", openApiEntry({ baseUrl: "https://localhost/v1" }), "invalid"],
    ["a base URL with credentials", openApiEntry({ baseUrl: "https://api.example.org@evil.example.com" }), "invalid"],
    ["a script token page", publicEntry({ tokenUrl: "javascript:alert(1)" }), "invalid"],
    ["a placeholder without a field", openApiEntry({ baseUrl: "https://{host}/v1" }), "invalid"],
    ["a key without a field", openApiEntry({ key: { ...BEARER, field: "other" } }), "invalid"],
    ["a host header", openApiEntry({ headers: { Host: "evil.example.com" } }), "invalid"],
    ["a line break in a header", openApiEntry({ headers: { "X-A": "a\r\nB: c" } }), "invalid"],
    ["a reserved connection name", publicEntry({ id: "import" }), "invalid"],
    ["a repeated id", publicEntry({ id: "keeper" }), "duplicate"],
    ["an API that signs in with OAuth", openApiEntry({}, { auth: "oauth", fields: [], key: undefined }), "invalid"],
    ["something that is not an entry", "text", "invalid"],
  ];
  for (const [name, entry, reason] of cases)
    test(name, () => {
      expect(read(entry)).toEqual({ item: undefined, reason });
    });
});

test("refuses another version, no usable entry and too many entries", () => {
  expect(readPublicCatalog(publicCatalog([publicEntry()], 2))).toBeNull();
  expect(readPublicCatalog(publicCatalog([publicEntry({ url: "x" })]))).toBeNull();
  expect(readPublicCatalog(publicCatalog(Array.from({ length: 10_001 }, () => null)))).toBeNull();
  for (const wrong of [null, [], "text", { version: 1 }]) expect(readPublicCatalog(wrong)).toBeNull();
});
