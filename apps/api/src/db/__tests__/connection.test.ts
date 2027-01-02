import { Database } from "bun:sqlite";
import { afterEach, expect, test } from "bun:test";
import { chmodSync, existsSync, mkdtempSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { env } from "@/config/env";
import { BUSY_TIMEOUT_MS, DATABASE_FILE, LEGACY_DATABASE_FILE } from "@/db/constants";
import { MIGRATIONS } from "@/db/schema";

const originalData = env.RUNELAY_DATA;
const originalAuditDays = env.RUNELAY_AUDIT_EVENT_RETENTION_DAYS;

afterEach(() => {
  env.RUNELAY_DATA = originalData;
  env.RUNELAY_AUDIT_EVENT_RETENTION_DAYS = originalAuditDays;
});

const loadConnection = (tag: string): Promise<typeof import("../connection")> => import(`../connection.ts?case=${tag}`);

const freshDir = () => mkdtempSync(join(tmpdir(), "runelay-connection-"));

test("creates the audit date index only when the server first enables audit retention", async () => {
  env.RUNELAY_DATA = freshDir();
  const hasIndex = async (tag: string) => {
    const { db } = await loadConnection(tag);
    try {
      return db.query("SELECT 1 FROM sqlite_master WHERE name = 'audit_events_organization_created'").get() !== null;
    } finally {
      db.close();
    }
  };
  env.RUNELAY_AUDIT_EVENT_RETENTION_DAYS = new Map();
  expect(await hasIndex("no-retention")).toBe(false);
  env.RUNELAY_AUDIT_EVENT_RETENTION_DAYS = new Map([["org", 30]]);
  expect(await hasIndex("enable-retention")).toBe(true);
  expect(await hasIndex("restart-retention")).toBe(true);
});

test("refuses a database that still uses the schema without organizations", async () => {
  const dir = freshDir();
  const old = new Database(join(dir, DATABASE_FILE), { create: true });
  old.run("CREATE TABLE sources (id TEXT PRIMARY KEY)");
  old.close();
  env.RUNELAY_DATA = dir;
  await expect(loadConnection("legacy-schema")).rejects.toThrow(dir);
});

test("creates the database private to the owner with secure delete on", async () => {
  const dir = join(freshDir(), "nested");
  env.RUNELAY_DATA = dir;
  const module = await loadConnection("private-file");
  module.db.run("CREATE TABLE marker (id INTEGER)");
  expect(statSync(dir).mode & 0o777).toBe(0o700);
  expect(statSync(join(dir, DATABASE_FILE)).mode & 0o777).toBe(0o600);
  expect(statSync(join(dir, `${DATABASE_FILE}-wal`)).mode & 0o777).toBe(0o600);
  const pragma = module.db.query<{ secure_delete: number }, []>("PRAGMA secure_delete").get();
  expect(pragma?.secure_delete).toBe(1);
  module.db.close();
});

test("waits a short time for a lock held by another process instead of failing at once", async () => {
  env.RUNELAY_DATA = freshDir();
  const module = await loadConnection("busy-timeout");
  const pragma = module.db.query<{ timeout: number }, []>("PRAGMA busy_timeout").get();
  expect(pragma?.timeout).toBe(BUSY_TIMEOUT_MS);
  expect(BUSY_TIMEOUT_MS).toBeGreaterThan(0);
  module.db.close();
});

test("tightens the permissions of an existing database", async () => {
  const dir = freshDir();
  const existing = new Database(join(dir, DATABASE_FILE), { create: true });
  existing.run("PRAGMA journal_mode = WAL");
  existing.run("CREATE TABLE marker (id INTEGER)");
  chmodSync(join(dir, DATABASE_FILE), 0o644);
  env.RUNELAY_DATA = dir;
  const module = await loadConnection("tighten-existing");
  expect(statSync(join(dir, DATABASE_FILE)).mode & 0o777).toBe(0o600);
  module.db.close();
  existing.close();
});

test("renames the legacy database file and its wal sidecar", async () => {
  const dir = freshDir();
  const legacy = new Database(join(dir, LEGACY_DATABASE_FILE), { create: true });
  legacy.run("CREATE TABLE marker (id INTEGER)");
  legacy.close();
  writeFileSync(join(dir, `${LEGACY_DATABASE_FILE}-wal`), "");
  env.RUNELAY_DATA = dir;
  const module = await loadConnection("legacy-file");
  expect(existsSync(join(dir, DATABASE_FILE))).toBe(true);
  expect(existsSync(join(dir, LEGACY_DATABASE_FILE))).toBe(false);
  const marker = module.db.query<{ name: string }, []>("SELECT name FROM sqlite_master WHERE name = 'marker'").get();
  expect(marker?.name).toBe("marker");
  module.db.close();
});

test("existing custom roles receive connections.write once", async () => {
  const dir = freshDir();
  const version = MIGRATIONS.findIndex((sql) => sql.startsWith("UPDATE organization_roles SET permissions"));
  const old = new Database(join(dir, DATABASE_FILE), { create: true });
  for (const sql of MIGRATIONS.slice(0, version)) old.run(sql);
  old.run(`PRAGMA user_version = ${version}`);
  const insert = old.query(
    "INSERT INTO organization_roles (organization_id, id, name, permissions) VALUES (?, ?, ?, ?)",
  );
  insert.run("org", "role_empty", "Empty", "[]");
  insert.run("org", "role_some", "Some", '["memories.write"]');
  insert.run("org", "role_has", "Has", '["connections.write","skills.write"]');
  insert.run("org", "role_malformed", "Malformed", '["memories.write"');
  old.close();
  env.RUNELAY_DATA = dir;
  const module = await loadConnection("roles-connections-write");
  const rows = module.db
    .query<{ id: string; permissions: string }, []>("SELECT id, permissions FROM organization_roles ORDER BY id")
    .all();
  expect(rows.map(({ id, permissions }) => [id, permissions])).toEqual([
    ["role_empty", '["connections.write"]'],
    ["role_has", '["connections.write","skills.write"]'],
    ["role_malformed", '["memories.write"'],
    ["role_some", '["memories.write","connections.write"]'],
  ]);
  module.db.close();
});

test("secrets keep every column, index and rule when the card type arrives", async () => {
  const dir = freshDir();
  const version = MIGRATIONS.findIndex((sql) => sql.startsWith("CREATE TABLE user_secrets_next"));
  const old = new Database(join(dir, DATABASE_FILE), { create: true });
  for (const sql of MIGRATIONS.slice(0, version)) old.run(sql);
  old.run(`PRAGMA user_version = ${version}`);
  const insert = old.query(
    `INSERT INTO user_secrets (organization_id, id, name, sealed, owner_id, created_at, updated_at, approval, vault_id,
       type, field_names) VALUES ('org', ?, ?, ?, 'ana', '2026-01-01', '2026-02-02', ?, ?, ?, ?)`,
  );
  insert.run("one", "token", "v2:a", "never", null, "key", null);
  insert.run("two", "token", "v2:b", "always", "vault", "login", '["username"]');
  const columns = "id, name, sealed, owner_id, created_at, updated_at, approval, vault_id, type, field_names";
  const before = old.query(`SELECT ${columns} FROM user_secrets ORDER BY id`).all();
  old.close();
  env.RUNELAY_DATA = dir;
  const { db } = await loadConnection("secrets-card-type");
  expect(db.query(`SELECT ${columns} FROM user_secrets ORDER BY id`).all()).toEqual(before);
  const add = db.query(
    "INSERT INTO user_secrets (organization_id, id, name, sealed, owner_id, vault_id, type) VALUES ('org', ?, ?, 'x', 'ana', ?, ?)",
  );
  add.run("three", "card", null, "card");
  expect(() => add.run("four", "token", null, "key")).toThrow("UNIQUE");
  expect(() => add.run("five", "token", "vault", "key")).toThrow("UNIQUE");
  expect(() => add.run("six", "other", null, "unknown")).toThrow("CHECK");
  db.close();
});

test("the knowledge history starts from the library that was already there, without changing it", async () => {
  const dir = freshDir();
  const version = MIGRATIONS.findIndex((sql) => sql.startsWith("CREATE TABLE knowledge_items"));
  const old = new Database(join(dir, DATABASE_FILE), { create: true });
  for (const sql of MIGRATIONS.slice(0, version)) old.run(sql);
  old.run(`PRAGMA user_version = ${version}`);
  old.run(`INSERT INTO memories (organization_id, slug, name, type, body, pinned, owner_user_id) VALUES
    ('org', 'pinned', 'Pinned', 'project', 'see [[own]]', 1, NULL), ('org', 'own', 'Own', 'user', 'text', 0, 'ana'),
    ('other', 'pinned', 'Same slug', 'project', 'text', 0, NULL)`);
  old.run(
    "INSERT INTO memory_versions (organization_id, slug, name, description, body) VALUES ('org', 'own', 'O', '', 'was')",
  );
  old.run("INSERT INTO skills (organization_id, slug, name, body) VALUES ('org', 'steps', 'Steps', 'do')");
  old.run(
    "INSERT INTO skill_files (organization_id, skill_slug, path, content, size) VALUES ('org', 'steps', 'a.md', 'hi', 2)",
  );
  const tables = ["memories", "memory_versions", "skills", "skill_files"];
  const before = tables.map((table) => old.query(`SELECT * FROM ${table}`).all());
  old.close();
  env.RUNELAY_DATA = dir;
  const { db } = await loadConnection("knowledge");
  const kept = before.map((rows, index) =>
    tables[index] === "skills" ? rows.map((row) => ({ ...(row as object), folder_id: null })) : rows,
  );
  expect(tables.map((table) => db.query(`SELECT * FROM ${table}`).all())).toEqual(kept);
  expect(
    db.query("SELECT organization_id, kind, slug, revision, status FROM knowledge_items ORDER BY rowid").all(),
  ).toHaveLength(4);
  expect(db.query("SELECT COUNT(DISTINCT id) AS total FROM knowledge_items WHERE status = 'current'").get()).toEqual({
    total: 4,
  });
  expect(db.query("SELECT COUNT(*) AS total FROM knowledge_events").get()).toEqual({ total: 0 });
  db.run("UPDATE skills SET body = 'do more' WHERE slug = 'steps'");
  expect(db.query("SELECT body, revision FROM knowledge_skill_versions").all()).toEqual([{ body: "do", revision: 1 }]);
  expect(db.query("SELECT content FROM knowledge_skill_files").all()).toEqual([{ content: "hi" }]);
  db.close();
  const again = await loadConnection("knowledge-restart");
  expect(again.db.query("SELECT COUNT(*) AS total FROM knowledge_items").get()).toEqual({ total: 4 });
  again.db.close();
});
