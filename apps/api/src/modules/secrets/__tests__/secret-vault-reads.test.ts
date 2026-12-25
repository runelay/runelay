import { Database } from "bun:sqlite";
import { beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SecretRequestView, SecretVaultView, SecretView } from "@runelay/shared";
import { db } from "@/db/connection";
import { DATABASE_FILE } from "@/db/constants";
import { MIGRATIONS } from "@/db/schema";
import { runCode } from "@/modules/gateway/services/execute.service";
import { findSource } from "@/modules/sources/repositories/source.repository";
import { startMcpUpstream } from "../../../../test/gateway-helpers";
import { createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { withEnv } from "../../../../test/sources-helpers";
import { changeRole, createRole, joinTeam, memberIdOf } from "../../../../test/team-helpers";
import {
  approve,
  createItem,
  createVault,
  PATIENT,
  readAs,
  requestStatus,
  send,
  waitForRequest,
} from "../../../../test/vault-helpers";

const VALUE = "vault-value";

type Agent = TestAccount & { keyId: string };
type Cut = { name: string; run: (agent: Agent, vault: SecretVaultView) => Promise<unknown> };

let owner: Agent;
let sequence = 0;

const loadConnection = (tag: string): Promise<typeof import("@/db/connection")> =>
  import(`../../../db/connection.ts?case=${tag}`);

const withKey = async (account: TestAccount): Promise<Agent> => ({
  ...account,
  keyId: (await createApiKey(account, "vault-agent")).id,
});

const teammate = async (name: string, role = "member") => withKey(await joinTeam(owner, name, role));

const vaultFor = async (access: NonNullable<SecretVaultView["access"]> = []) => {
  sequence += 1;
  const { status, data } = await createVault(owner, `Reads ${sequence}`, access);
  expect(status).toBe(201);
  return data;
};

const itemIn = async (vaultId: string | null, account: Agent = owner, json: Record<string, unknown> = {}) => {
  sequence += 1;
  const created = await createItem(account, {
    name: `read-${sequence}`,
    vaultId,
    apiKeyIds: [account.keyId],
    ...json,
  });
  expect(created.status).toBe(201);
  return created.data;
};

const grant = async (agent: Agent, { id }: SecretView) =>
  expect((await send(agent, "PATCH", `/v1/secrets/${id}`, { apiKeyIds: [agent.keyId] })).status).toBe(200);

const read = (agent: Agent, args: Record<string, string>, wait?: typeof PATIENT) =>
  readAs(agent, agent.keyId, args, wait);

beforeAll(async () => {
  owner = await withKey(await signUp("Reads Owner"));
});

describe("live access", () => {
  const cuts: Cut[] = [
    { name: "a role change", run: async (agent) => changeRole(owner, await memberIdOf(owner, agent), "viewer") },
    {
      name: "removing the row",
      run: (_agent, vault) => send(owner, "PATCH", `/v1/secrets/vaults/${vault.id}`, { access: [] }),
    },
    {
      name: "removing the member",
      run: async (agent) => send(owner, "DELETE", `/v1/organizations/members/${await memberIdOf(owner, agent)}`),
    },
  ];

  for (const { name, run } of cuts) {
    test(`${name} cuts the agent's read at once`, async () => {
      const agent = await teammate("Cut Member");
      const vault = await vaultFor([{ roleId: "member", level: "use" }]);
      const item = await itemIn(vault.id);
      await grant(agent, item);
      expect((await read(agent, { name: item.name })).data).toEqual({ name: item.name, value: VALUE });
      await run(agent, vault);
      const refused = await read(agent, { name: item.name });
      expect(refused).toMatchObject({ data: null, error: { code: "FORBIDDEN" } });
      expect(JSON.stringify(refused)).not.toContain(vault.name);
      expect((await read(owner, { name: item.name })).data?.value).toBe(VALUE);
    });

    test(`${name} during the approval wait refuses and drops the request`, async () => {
      const agent = await teammate("Waiting Member");
      const vault = await vaultFor([{ roleId: "member", level: "use" }]);
      const item = await itemIn(vault.id, owner, { approval: "always" });
      await grant(agent, item);
      const reading = read(agent, { name: item.name }, PATIENT);
      const id = await waitForRequest(item.id);
      await run(agent, vault);
      expect(await reading).toMatchObject({ data: null, error: { code: "FORBIDDEN" } });
      expect((await approve(agent, id)).status).toBeGreaterThanOrEqual(400);
      expect(["expired", undefined]).toContain(requestStatus(id));
    });
  }

  test("deleting the role cuts its holders and drops their requests", async () => {
    const role = (await createRole(owner, "Short Lived", [])).data;
    const agent = await teammate("Role Holder", role.id);
    const vault = await vaultFor([{ roleId: role.id, level: "use" }]);
    const item = await itemIn(vault.id, owner, { approval: "always" });
    await grant(agent, item);
    await read(agent, { name: item.name });
    const id = await waitForRequest(item.id);
    expect((await send(owner, "DELETE", `/v1/organizations/roles/${role.id}`)).status).toBe(200);
    expect(requestStatus(id)).toBe("expired");
    expect((await read(agent, { name: item.name })).error?.code).toBe("FORBIDDEN");
  });

  test("a role changed straight in the database is refused after the approval", async () => {
    const agent = await teammate("Direct Change");
    const vault = await vaultFor([{ roleId: "member", level: "use" }]);
    const item = await itemIn(vault.id, owner, { approval: "always" });
    await grant(agent, item);
    await read(agent, { name: item.name });
    const id = await waitForRequest(item.id);
    expect((await approve(agent, id)).status).toBe(200);
    db.query("UPDATE member SET role = 'viewer' WHERE userId = ?").run(agent.userId);
    expect((await read(agent, { name: item.name })).error?.code).toBe("FORBIDDEN");
    expect(requestStatus(id)).toBe("approved");
  });

  test("a grant alone never reads a vault the owner of the key cannot see", async () => {
    const agent = await teammate("Forced Grant");
    const item = await itemIn((await vaultFor()).id);
    db.query("INSERT INTO user_secret_grants (organization_id, secret_id, api_key_id) VALUES (?, ?, ?)").run(
      owner.organizationId,
      item.id,
      agent.keyId,
    );
    expect((await read(agent, { name: item.name })).error?.code).toBe("FORBIDDEN");
    expect(await readAs(agent, agent.keyId, {}, undefined, "list_secrets")).toMatchObject({ data: [] });
  });
});

describe("approvals in a shared vault", () => {
  test("each person approves only their own agents", async () => {
    const agent = await teammate("Own Approver");
    const vault = await vaultFor([{ roleId: "member", level: "use" }]);
    const item = await itemIn(vault.id, owner, { approval: "always" });
    await grant(agent, item);
    await read(agent, { name: item.name });
    const id = await waitForRequest(item.id);
    expect((await approve(owner, id)).status).toBe(404);
    const view = await send<SecretRequestView>(agent, "GET", `/v1/secrets/requests/${id}`);
    expect(view.data).toMatchObject({ secretName: item.name, vaultName: vault.name });
    expect((await approve(agent, id)).status).toBe(200);
    expect((await read(agent, { name: item.name })).data?.value).toBe(VALUE);
  });

  test("changing value, mode or vault, or deleting, drops everyone's requests", async () => {
    const agent = await teammate("Dropped");
    const access = [{ roleId: "member", level: "use" as const }];
    const target = await vaultFor(access);
    const changes = [
      (id: string) => send(owner, "PATCH", `/v1/secrets/${id}`, { value: "changed" }),
      (id: string) => send(owner, "PATCH", `/v1/secrets/${id}`, { approval: "hour" }),
      (id: string) => send(owner, "PATCH", `/v1/secrets/${id}`, { vaultId: target.id }),
      (id: string) => send(owner, "DELETE", `/v1/secrets/${id}`),
    ];
    for (const change of changes) {
      const item = await itemIn((await vaultFor(access)).id, owner, { approval: "always" });
      await grant(agent, item);
      await read(agent, { name: item.name });
      await read(owner, { name: item.name });
      const live = () =>
        db.query("SELECT 1 FROM secret_requests WHERE secret_id = ? AND status IN ('pending', 'approved')").all(item.id)
          .length;
      expect(live()).toBe(2);
      expect((await change(item.id)).status).toBe(200);
      expect(live()).toBe(0);
    }
  });

  test("changing own keys drops only the requests of those keys", async () => {
    const agent = await teammate("Own Keys");
    const item = await itemIn((await vaultFor([{ roleId: "member", level: "use" }])).id, owner, { approval: "always" });
    await read(owner, { name: item.name });
    const ownerRequest = await waitForRequest(item.id);
    await grant(agent, item);
    await read(agent, { name: item.name });
    const pending = () =>
      db
        .query<{ id: string }, [string]>("SELECT id FROM secret_requests WHERE secret_id = ? AND status = 'pending'")
        .all(item.id)
        .map(({ id }) => id);
    expect(pending()).toHaveLength(2);
    expect((await send(agent, "PATCH", `/v1/secrets/${item.id}`, { apiKeyIds: [] })).status).toBe(200);
    expect(pending()).toEqual([ownerRequest]);
  });
});

describe("read_secret arguments", () => {
  test("an ambiguous name asks for the vault and lists only granted ones", async () => {
    const [first, second, silent] = [await vaultFor(), await vaultFor(), await vaultFor()];
    const name = "ambiguous";
    await itemIn(null, owner, { name, value: "from-personal" });
    await itemIn(first.id, owner, { name, value: "from-first" });
    expect((await read(owner, { name })).error?.message).not.toContain(second.name);
    await itemIn(second.id, owner, { name, value: "from-second" });
    await itemIn(silent.id, owner, { name, apiKeyIds: [] });
    const refused = await read(owner, { name });
    expect(refused.error?.code).toBe("INVALID_INPUT");
    for (const vault of ["personal", first.name, second.name]) expect(refused.error?.message).toContain(`"${vault}"`);
    expect(refused.error?.message).not.toContain(silent.name);
    expect((await read(owner, { name, vault: "Personal" })).data?.value).toBe("from-personal");
    expect((await read(owner, { name, vault: first.name.toUpperCase() })).data?.value).toBe("from-first");
    const [notGranted, unknown] = [
      await read(owner, { name, vault: silent.name }),
      await read(owner, { name, vault: "missing" }),
    ];
    expect(notGranted.error?.code).toBe("FORBIDDEN");
    expect(notGranted.error).toEqual(unknown.error);
  });

  test("several fields come together or one by one", async () => {
    const fields = [
      { name: "USER", value: "ana" },
      { name: "__proto__", value: "odd" },
    ];
    const item = await itemIn(null, owner, { type: "login", fields });
    const caller = { organizationId: owner.organizationId, apiKeyId: owner.keyId, viewerId: owner.userId };
    const code = `const { data } = await runelay.read_secret({ name: "${item.name}" }); return Object.entries(data.fields);`;
    const output = await runCode(caller, code, { allowWrites: true });
    expect(output.data?.result).toEqual([
      ["USER", "ana"],
      ["__proto__", "odd"],
    ]);
    expect((await read(owner, { name: item.name, field: "USER" })).data).toEqual({ name: item.name, value: "ana" });
    const unknown = await read(owner, { name: item.name, field: "PASS" });
    expect(unknown.error?.code).toBe("INVALID_INPUT");
    expect(unknown.error?.message).toContain("USER");
    expect(unknown.error?.message).not.toContain("ana");
    const single = await itemIn(null);
    expect((await read(owner, { name: single.name, field: "USER" })).error?.code).toBe("INVALID_INPUT");
  });

  test("a wrong field is refused before asking for approval", async () => {
    const fields = [{ name: "USER", value: "ana" }];
    const item = await itemIn(null, owner, { type: "login", fields, approval: "always" });
    expect((await read(owner, { name: item.name, field: "PASS" })).error?.code).toBe("INVALID_INPUT");
    expect(db.query("SELECT 1 FROM secret_requests WHERE secret_id = ?").get(item.id)).toBeNull();
  });

  test("list_secrets tells the vault, the type and the field names", async () => {
    const agent = await teammate("Lister");
    const vault = await vaultFor([{ roleId: "member", level: "use" }]);
    const item = await itemIn(vault.id, owner, { type: "env", fields: [{ name: "TOKEN", value: "hidden-value" }] });
    await grant(agent, item);
    const own = await itemIn(null, agent);
    const listed = await readAs(agent, agent.keyId, {}, undefined, "list_secrets");
    expect(listed.data).toMatchObject([
      { name: item.name, vault: vault.name, type: "env", fields: ["TOKEN"] },
      { name: own.name, vault: "personal", type: "key", fields: null },
    ]);
    expect(JSON.stringify(listed)).not.toContain("hidden-value");
  });

  test("the activity never shows a read to anyone but the owner of the key", async () => {
    const agent = await teammate("Private Reader");
    const admin = await joinTeam(owner, "Curious Admin", "admin");
    const item = await itemIn(null, agent);
    expect((await read(agent, { name: item.name })).data?.value).toBe(VALUE);
    const calls = async (account: TestAccount) =>
      JSON.stringify(await send(account, "GET", `/v1/activity/calls?query=${item.name}`));
    expect(await calls(agent)).toContain(item.name);
    for (const account of [admin, owner]) expect(await calls(account)).not.toContain(`read_secret:${item.name}`);
    expect(await calls(agent)).not.toContain(VALUE);
  });
});

test("add_connection takes vault and field and refuses several fields without field", async () => {
  const upstream = startMcpUpstream();
  const restore = withEnv("RUNELAY_ALLOW_PRIVATE_URLS", true);
  try {
    const vault = await vaultFor();
    const item = await itemIn(vault.id, owner, {
      type: "env",
      approval: "always",
      fields: [
        { name: "FIRST", value: "one" },
        { name: "SECOND", value: "two" },
      ],
    });
    const caller = { organizationId: owner.organizationId, apiKeyId: owner.keyId, viewerId: owner.userId };
    const add = async (secretHeaders: Record<string, unknown>) => {
      const input = JSON.stringify({ name: "vaulted", kind: "mcp", url: upstream.url("/mcp"), secretHeaders });
      const output = await runCode(caller, `return await runelay.add_connection(${input});`, {
        allowWrites: true,
        secretWait: { budgetMs: 0, pollMs: 5 },
      });
      return output.data?.result as { data: { status: string } | null; error: { code: string; message: string } };
    };
    const secret = item.name;
    const incomplete = await add({ "x-upstream": { secret } });
    expect(incomplete.error.code).toBe("INVALID_INPUT");
    expect(incomplete.error.message).toContain("FIRST");
    expect(db.query("SELECT 1 FROM secret_requests WHERE secret_id = ?").get(item.id)).toBeNull();
    const refs = {
      "x-upstream": { secret, vault: vault.name, field: "FIRST" },
      "x-copy": { secret, field: "SECOND", prefix: "Bearer " },
    };
    expect((await add(refs)).error.code).toBe("APPROVAL_REQUIRED");
    const id = await waitForRequest(item.id);
    await approve(owner, id);
    expect((await add(refs)).data?.status).toBe("connected");
    expect(requestStatus(id)).toBe("used");
    const source = findSource({ organizationId: owner.organizationId, name: "vaulted" });
    expect(source.data?.config).toMatchObject({ headers: { "x-upstream": "one", "x-copy": "Bearer two" } });
  } finally {
    restore();
    upstream.server.stop(true);
  }
});

test("an upgraded database keeps secrets, grants and requests as personal keys", async () => {
  const dir = mkdtempSync(join(tmpdir(), "runelay-secret-vaults-"));
  const version = MIGRATIONS.findIndex((sql) => sql.startsWith("CREATE TABLE IF NOT EXISTS secret_vaults"));
  const old = new Database(join(dir, DATABASE_FILE), { create: true });
  for (const sql of MIGRATIONS.slice(0, version)) old.run(sql);
  old.run(`PRAGMA user_version = ${version}`);
  old.run(`INSERT INTO user_secrets (organization_id, id, name, sealed, owner_id)
    VALUES ('org', 'a', 'same', 'sealed-a', 'u1'), ('org', 'b', 'same', 'sealed-b', 'u2')`);
  old.run("INSERT INTO user_secret_grants (organization_id, secret_id, api_key_id) VALUES ('org', 'a', 'k')");
  old.close();
  const restore = withEnv("RUNELAY_DATA", dir);
  try {
    const { db: upgraded } = await loadConnection("secret-vaults");
    expect(
      upgraded.query("SELECT id, sealed, vault_id, type, field_names FROM user_secrets ORDER BY id").values(),
    ).toEqual([
      ["a", "sealed-a", null, "key", null],
      ["b", "sealed-b", null, "key", null],
    ]);
    expect(upgraded.query("SELECT secret_id, api_key_id FROM user_secret_grants").values()).toEqual([["a", "k"]]);
    const insert = (id: string, name: string, ownerId: string, vaultId: string | null) =>
      upgraded
        .query(
          "INSERT INTO user_secrets (organization_id, id, name, sealed, owner_id, vault_id) VALUES ('org', ?, ?, 's', ?, ?)",
        )
        .run(id, name, ownerId, vaultId);
    expect(() => insert("c", "same", "u1", null)).toThrow();
    insert("d", "same", "u1", "v1");
    insert("e", "same", "u1", "v2");
    expect(() => insert("f", "same", "u2", "v1")).toThrow();
    upgraded.close();
  } finally {
    restore();
  }
});
