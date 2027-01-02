import { afterEach, beforeEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { db } from "@/db/connection";
import { insertSource, rehashSourceUrls, upsertSources } from "@/modules/sources/repositories/source.repository";
import { hashUrl, URL_HASH_REVISION, URL_HASH_SETTING } from "@/modules/sources/utils/url-hash";
import { findSetting, storeSetting } from "@/modules/system/repositories/settings.repository";
import { withQueryFault } from "../../../../../test/db-fault-helpers";

const organizationId = "org-rehash";
const url = "https://mcp.example.com/mcp?token=secret";
const urlHashOf = (name: string) =>
  db
    .query<{ urlHash: string | null }, [string, string]>(
      "SELECT url_hash AS urlHash FROM sources WHERE organization_id = ? AND name = ?",
    )
    .get(organizationId, name)?.urlHash;

beforeEach(() => {
  db.run("SAVEPOINT source_hashes");
  db.run("DELETE FROM sources");
  db.query("DELETE FROM settings WHERE key = ?").run(URL_HASH_SETTING);
});

afterEach(() => {
  db.run("ROLLBACK TO source_hashes");
  db.run("RELEASE source_hashes");
});

const withoutScan = () => withQueryFault((sql) => sql.includes("FROM sources"), rehashSourceUrls);

test("url hashes are keyed by the server secret", () => {
  expect(hashUrl(url)).not.toBe(createHash("sha256").update(url.toLowerCase()).digest("hex"));
  expect(hashUrl("HTTPS://mcp.example.com/mcp/ ")).toBe(hashUrl("https://mcp.example.com/mcp"));
});

test("rehashSourceUrls rewrites hashes stored with the old function once", () => {
  expect(insertSource(organizationId, { name: "legacy", config: { kind: "mcp", url, headers: {} } }).error).toBeNull();
  const legacy = createHash("sha256").update(url.toLowerCase()).digest("hex");
  db.query("UPDATE sources SET url_hash = ? WHERE organization_id = ? AND name = ?").run(
    legacy,
    organizationId,
    "legacy",
  );
  expect(rehashSourceUrls().data).toBeGreaterThanOrEqual(1);
  expect(urlHashOf("legacy")).toBe(hashUrl(url));
  expect(withoutScan().data).toBe(0);
});

test("an empty backfill stays complete across inserts and updates with current hashes", () => {
  expect(rehashSourceUrls().data).toBe(0);
  expect(insertSource(organizationId, { name: "docs", config: { kind: "mcp", url, headers: {} } }).error).toBeNull();
  const next = "https://next.example.com";
  expect(
    upsertSources(organizationId, [{ name: "docs", config: { kind: "mcp", url: next, headers: {} } }]).error,
  ).toBeNull();
  expect(withoutScan().data).toBe(0);
  expect(urlHashOf("docs")).toBe(hashUrl(next));
});

test("a different key revision triggers a fresh pass and unreadable rows keep it pending", () => {
  expect(storeSetting(URL_HASH_SETTING, "previous").error).toBeNull();
  expect(insertSource(organizationId, { name: "docs", config: { kind: "mcp", url, headers: {} } }).error).toBeNull();
  db.run("UPDATE sources SET url_hash = 'old'");
  db.run("INSERT INTO sources (organization_id, name, config, oauth) VALUES ('other', 'bad', 'unreadable', '{}')");
  expect(rehashSourceUrls().data).toBe(1);
  expect(urlHashOf("docs")).toBe(hashUrl(url));
  expect(findSetting(URL_HASH_SETTING).data).not.toBe(URL_HASH_REVISION);
  db.run("DELETE FROM sources WHERE name = 'bad'");
  expect(rehashSourceUrls().data).toBe(0);
  expect(findSetting(URL_HASH_SETTING).data).toBe(URL_HASH_REVISION);
  expect(withoutScan().data).toBe(0);
});

test("failure to persist the marker rolls back and permits retry", () => {
  expect(insertSource(organizationId, { name: "docs", config: { kind: "mcp", url, headers: {} } }).error).toBeNull();
  db.run("UPDATE sources SET url_hash = 'old'");
  expect(withQueryFault((sql) => sql.includes("INSERT INTO settings"), rehashSourceUrls).error?.code).toBe(
    "STORAGE_FAILED",
  );
  expect(urlHashOf("docs")).toBe("old");
  expect(rehashSourceUrls().data).toBe(1);
  expect(withoutScan().data).toBe(0);
});
