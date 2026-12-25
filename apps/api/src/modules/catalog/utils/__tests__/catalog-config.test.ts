import { describe, expect, test } from "bun:test";
import type { CatalogInstallOptions, CatalogItem } from "@/modules/catalog/types/catalog.types";
import { buildConfig, readFields } from "@/modules/catalog/utils/catalog-config";
import { readPublicCatalog } from "@/modules/catalog/utils/public-catalog";
import { BEARER, openApiEntry, publicCatalog, publicEntry, TOKEN } from "./public-fixtures";

const SECRET = "s3cret-value";

const itemOf = (entry: unknown): CatalogItem => {
  const item = readPublicCatalog(publicCatalog([entry]))?.sections[0]?.items[0];
  if (!item) throw new Error("hidden entry");
  return item;
};

const configure = (entry: unknown, options: CatalogInstallOptions) => {
  const item = itemOf(entry);
  const values = readFields(item, options);
  return values.error ? values : buildConfig(item, values.data, {});
};

const HOST = { name: "host", secret: false };
const templated = openApiEntry(
  { baseUrl: "https://{host}.example.org/v1", headers: { "X-Env": "{env}", authorization: "Token {token}" } },
  {
    requires: ["fields", "templates"],
    fields: [TOKEN, HOST, { name: "env", secret: false, choices: ["live", "test"], default: "live" }],
  },
);

describe("credentials", () => {
  test("sends a header key with its prefix, on MCP and OpenAPI", () => {
    const mcp = publicEntry({
      auth: "api_key",
      fields: [TOKEN],
      connection: { kind: "mcp", key: { ...BEARER, name: "X-Api-Key", prefix: "" } },
    });
    expect(configure(mcp, { token: SECRET }).data).toEqual({
      kind: "mcp",
      url: "https://mcp.acme.example.org/mcp",
      headers: { "X-Api-Key": SECRET },
    });
    expect(configure(openApiEntry(), { fields: { token: SECRET } }).data).toEqual({
      kind: "openapi",
      spec: "https://specs.example.org/api.json",
      baseUrl: "https://api.example.org/v1",
      headers: { Authorization: `Bearer ${SECRET}` },
      query: {},
    });
  });

  test("sends a query key and fixed headers", () => {
    const entry = openApiEntry({ key: { type: "query", name: "api_key", field: "token" }, headers: { Version: "2" } });
    expect(configure(entry, { token: SECRET }).data).toMatchObject({
      headers: { Version: "2" },
      query: { api_key: SECRET },
    });
  });

  test("builds basic credentials over UTF-8 and leaves a null part empty", () => {
    const basic = (passwordField: string | null) =>
      openApiEntry(
        { key: { type: "basic", usernameField: "token", passwordField } },
        { requires: ["basic_auth"], fields: [TOKEN, { name: "pass", secret: true, default: "x" }] },
      );
    const encoded = (text: string) => `Basic ${Buffer.from(text, "utf8").toString("base64")}`;
    expect(configure(basic(null), { fields: { token: "açaí" } }).data).toMatchObject({
      headers: { Authorization: encoded("açaí:") },
    });
    expect(configure(basic("pass"), { fields: { token: "a", pass: "b" } }).data).toMatchObject({
      headers: { Authorization: encoded("a:b") },
    });
  });

  test("fills templates, takes defaults and lets the template win over the key", () => {
    expect(configure(templated, { fields: { token: SECRET, host: "eu-1" } }).data).toMatchObject({
      baseUrl: "https://eu-1.example.org/v1",
      headers: { "X-Env": "live", authorization: `Token ${SECRET}` },
    });
  });

  test("a single token goes to the only secret field", () => {
    const entry = openApiEntry({ key: { ...BEARER, field: "apiKey" } }, { fields: [{ name: "apiKey", secret: true }] });
    expect(configure(entry, { token: SECRET }).data).toMatchObject({ headers: { Authorization: `Bearer ${SECRET}` } });
  });
});

describe("refusals, never repeating the value", () => {
  const fields = { token: SECRET, host: "eu-1" };
  const cases: [string, unknown, CatalogInstallOptions][] = [
    ["a missing field", templated, { fields: { token: SECRET } }],
    ["an unknown field", templated, { fields: { ...fields, [SECRET]: SECRET } }],
    ["a value outside the choices", templated, { fields: { ...fields, env: SECRET } }],
    ["a control character", templated, { fields: { ...fields, token: `${SECRET}\n${SECRET}` } }],
    ["a value a header cannot carry", openApiEntry(), { token: `${SECRET}€` }],
    ["a token for an entry without fields", publicEntry(), { token: SECRET }],
    ["no key at all", openApiEntry(), {}],
    ...["evil.com/", "evil.com#", "evil.com?", "a@evil.com", "evil.com:8080", "a\\b", "..", "é"].map(
      (host): [string, unknown, CatalogInstallOptions] => [
        `the host ${host}`,
        templated,
        { fields: { ...fields, host } },
      ],
    ),
  ];
  for (const [name, entry, options] of cases)
    test(name, () => {
      const { error } = configure(entry, options);
      expect(error?.code).toBe("INVALID_INPUT");
      expect(error?.message).not.toContain(SECRET);
    });

  test("a control character in a query key", () => {
    const entry = openApiEntry({ key: { type: "query", name: "api_key", field: "token" } });
    expect(configure(entry, { token: `${SECRET}\u0000x` }).error?.code).toBe("INVALID_INPUT");
  });

  test("a whole host the person types must be public", () => {
    const entry = openApiEntry({ baseUrl: "https://{host}/v1" }, { requires: ["templates"], fields: [TOKEN, HOST] });
    const at = (host: string) => configure(entry, { fields: { token: SECRET, host } });
    expect(at("crm.example.org").data).toMatchObject({ baseUrl: "https://crm.example.org/v1" });
    for (const host of ["localhost", "10.0.0.1", "127.1", "nas.local"])
      expect(at(host).error?.code).toBe("INVALID_INPUT");
  });
});
