import { beforeAll, describe, expect, test } from "bun:test";
import type { Page, RoleView, SecretVaultView, SecretView } from "@runelay/shared";
import { db } from "@/db/connection";
import { call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { accept, changeRole, createRole, invite, joinTeam, memberIdOf, tokenOf } from "../../../../test/team-helpers";
import { createItem, createVault, itemsOf, send, vaultsOf } from "../../../../test/vault-helpers";

let owner: TestAccount;
let admin: TestAccount;
let member: TestAccount;
let viewer: TestAccount;
let manager: TestAccount;
let managerRole: RoleView;
let sequence = 0;

const unique = (prefix: string) => {
  sequence += 1;
  return `${prefix}-${sequence}`;
};

const vaultFor = async (access: SecretVaultView["access"] = []) => {
  const { status, data } = await createVault(owner, unique("Vault"), access ?? []);
  expect(status).toBe(201);
  return data;
};

const itemIn = async (vaultId: string | null, account = owner, json: Record<string, unknown> = {}) => {
  const { status, data } = await createItem(account, { name: unique("item"), vaultId, ...json });
  expect(status).toBe(201);
  return data;
};

const newRole = async (name: string, permissions: Parameters<typeof createRole>[2]) =>
  (await createRole(owner, unique(name), permissions)).data;

beforeAll(async () => {
  owner = await signUp("Vault Owner");
  admin = await joinTeam(owner, "Vault Admin", "admin");
  member = await joinTeam(owner, "Vault Member");
  viewer = await joinTeam(owner, "Vault Viewer", "viewer");
  managerRole = await newRole("Manager", ["roles.manage", "members.invite", "members.manage"]);
  manager = await joinTeam(owner, "Vault Manager", managerRole.id);
});

describe("who sees a vault", () => {
  test("a role without access gets 404 and no name or count anywhere", async () => {
    const vault = await vaultFor([{ roleId: "viewer", level: "use" }]);
    const item = await itemIn(vault.id);
    expect((await vaultsOf(member)).vaults.map(({ id }) => id)).not.toContain(vault.id);
    const listed = await itemsOf(member);
    expect(listed).toEqual({ items: [], total: 0, nextCursor: null });
    expect((await itemsOf(member, `?q=${item.name}`)).total).toBe(0);
    const hidden = await send(member, "GET", `/v1/secrets?vault=${vault.id}`);
    const unknown = await send(member, "GET", "/v1/secrets?vault=nope");
    expect(hidden.status).toBe(404);
    expect(hidden.error).toEqual(unknown.error);
    const attempts = [
      send(member, "GET", `/v1/secrets/${item.id}`),
      send(member, "PATCH", `/v1/secrets/${item.id}`, { apiKeyIds: [] }),
      send(member, "PATCH", `/v1/secrets/${item.id}`, { value: "stolen" }),
      send(member, "DELETE", `/v1/secrets/${item.id}`),
      send(member, "PATCH", `/v1/secrets/vaults/${vault.id}`, { color: "green" }),
      send(member, "DELETE", `/v1/secrets/vaults/${vault.id}`),
      send(manager, "PATCH", `/v1/secrets/vaults/${vault.id}`, { color: "green" }),
      createItem(member, { name: item.name, vaultId: vault.id }),
    ];
    for (const { status, error } of await Promise.all(attempts)) {
      expect(status).toBe(404);
      expect(JSON.stringify(error)).not.toContain(vault.name);
      expect(JSON.stringify(error)).not.toContain(item.name);
    }
  });

  test("owner and admin always edit, a use role only sees names", async () => {
    const vault = await vaultFor([{ roleId: "viewer", level: "use" }]);
    const item = await itemIn(vault.id, owner, { type: "env", fields: [{ name: "TOKEN", value: "hidden-value" }] });
    const seenBy = async (account: TestAccount) => (await vaultsOf(account)).vaults.find(({ id }) => id === vault.id);
    const access = [{ roleId: "viewer", level: "use" }];
    expect(await seenBy(owner)).toMatchObject({ level: "edit", canManage: true, itemCount: 1, access });
    expect(await seenBy(admin)).toMatchObject({ level: "edit", canManage: true, access });
    expect(await seenBy(viewer)).toMatchObject({ level: "use", canManage: false, itemCount: 1, access: null });
    const view = await send<SecretView>(viewer, "GET", `/v1/secrets/${item.id}`);
    expect(view.data).toMatchObject({ level: "use", type: "env", fieldNames: ["TOKEN"], vaultName: vault.name });
    expect(JSON.stringify(view)).not.toContain("hidden-value");
  });

  test("use cannot create, change, move or delete", async () => {
    const vault = await vaultFor([{ roleId: "viewer", level: "use" }]);
    const item = await itemIn(vault.id);
    const own = await itemIn(null, viewer);
    const attempts = [
      createItem(viewer, { name: "blocked", vaultId: vault.id }),
      send(viewer, "PATCH", `/v1/secrets/${item.id}`, { name: "blocked" }),
      send(viewer, "PATCH", `/v1/secrets/${item.id}`, { value: "blocked" }),
      send(viewer, "PATCH", `/v1/secrets/${item.id}`, { approval: "always" }),
      send(viewer, "PATCH", `/v1/secrets/${item.id}`, { vaultId: null }),
      send(viewer, "PATCH", `/v1/secrets/${item.id}`, { approval: "always", apiKeyIds: [] }),
      send(viewer, "PATCH", `/v1/secrets/${own.id}`, { vaultId: vault.id }),
      send(viewer, "DELETE", `/v1/secrets/${item.id}`),
    ];
    for (const { status } of await Promise.all(attempts)) expect(status).toBe(403);
    expect((await send<SecretView>(owner, "GET", `/v1/secrets/${item.id}`)).data).toEqual(item);
  });

  test("an admin never sees a personal item", async () => {
    const personal = await itemIn(null, member);
    expect((await itemsOf(admin, `?q=${personal.name}`)).total).toBe(0);
    expect((await vaultsOf(admin)).personalCount).toBe(0);
    expect((await vaultsOf(member)).personalCount).toBeGreaterThan(0);
    expect((await send(admin, "GET", `/v1/secrets/${personal.id}`)).status).toBe(404);
    expect((await send(admin, "PATCH", `/v1/secrets/${personal.id}`, { apiKeyIds: [] })).status).toBe(404);
    expect((await send(admin, "DELETE", `/v1/secrets/${personal.id}`)).status).toBe(404);
  });

  test("another organization sees nothing", async () => {
    const outsider = await signUp("Vault Outsider");
    const vault = await vaultFor();
    const item = await itemIn(vault.id);
    expect((await vaultsOf(outsider)).vaults).toEqual([]);
    expect((await send(outsider, "GET", `/v1/secrets/${item.id}`)).status).toBe(404);
    expect((await send(outsider, "DELETE", `/v1/secrets/vaults/${vault.id}`)).status).toBe(404);
  });

  test("api keys are refused on every panel route", async () => {
    const vault = await vaultFor();
    const item = await itemIn(vault.id);
    const { key } = await createApiKey(owner, "vault-key");
    const json = { name: "from-key", color: "blue", access: [] };
    const attempts = [
      call("/v1/secrets/vaults", { bearer: key }),
      call("/v1/secrets/vaults", { method: "POST", bearer: key, json }),
      call(`/v1/secrets/vaults/${vault.id}`, { method: "PATCH", bearer: key, json }),
      call(`/v1/secrets/vaults/${vault.id}`, { method: "DELETE", bearer: key }),
      call(`/v1/secrets/${item.id}`, { bearer: key }),
    ];
    for (const { status } of await Promise.all(attempts)) expect(status).toBe(403);
    expect((await call("/v1/secrets/vaults")).status).toBe(401);
  });
});

describe("managing vaults", () => {
  test("needs roles.manage and edit in the vault", async () => {
    expect((await createVault(member, unique("Denied"))).status).toBe(403);
    const editable = await vaultFor([{ roleId: "member", level: "edit" }]);
    expect((await vaultsOf(member)).vaults.find(({ id }) => id === editable.id)).toMatchObject({
      level: "edit",
      canManage: false,
      access: null,
    });
    const usable = await vaultFor([{ roleId: managerRole.id, level: "use" }]);
    for (const [account, id] of [
      [member, editable.id],
      [manager, usable.id],
    ] as const) {
      expect((await send(account, "PATCH", `/v1/secrets/vaults/${id}`, { name: unique("Denied") })).status).toBe(403);
      expect((await send(account, "PATCH", `/v1/secrets/vaults/${id}`, { access: [] })).status).toBe(403);
      expect((await send(account, "DELETE", `/v1/secrets/vaults/${id}`)).status).toBe(403);
    }
  });

  test("the actor keeps edit after creating and after changing the access", async () => {
    expect((await createVault(manager, unique("Lost"))).status).toBe(400);
    expect((await createVault(manager, unique("Lost"), [{ roleId: managerRole.id, level: "use" }])).status).toBe(400);
    const kept = await createVault(manager, unique("Kept"), [{ roleId: managerRole.id, level: "edit" }]);
    expect(kept.status).toBe(201);
    const path = `/v1/secrets/vaults/${kept.data.id}`;
    for (const access of [[], [{ roleId: managerRole.id, level: "use" }], [{ roleId: "member", level: "edit" }]])
      expect((await send(manager, "PATCH", path, { access })).status).toBe(400);
    expect((await vaultsOf(manager)).vaults.find(({ id }) => id === kept.data.id)?.level).toBe("edit");
  });

  test("refuses rows for owner, admin, unknown roles, repeated roles and viewer with edit", async () => {
    const other = await signUp("Vault Foreign");
    const foreign = (await createRole(other, "Foreign", [])).data;
    const refused = [
      [{ roleId: "owner", level: "edit" }],
      [{ roleId: "admin", level: "use" }],
      [{ roleId: "role_missing", level: "use" }],
      [{ roleId: foreign.id, level: "use" }],
      [{ roleId: "viewer", level: "edit" }],
      [
        { roleId: "member", level: "use" },
        { roleId: "member", level: "edit" },
      ],
    ] as NonNullable<SecretVaultView["access"]>[];
    const vault = await vaultFor();
    for (const access of refused) {
      expect((await createVault(owner, unique("Refused"), access)).status).toBe(400);
      expect((await send(owner, "PATCH", `/v1/secrets/vaults/${vault.id}`, { access })).status).toBe(400);
    }
  });

  test("a name is unique without case and personal is reserved", async () => {
    const vault = (await createVault(owner, "Produção")).data;
    expect((await createVault(owner, "PRODUÇÃO")).status).toBe(409);
    for (const name of ["personal", " Personal "]) expect((await createVault(owner, name)).status).toBe(400);
    const other = await vaultFor();
    expect((await send(owner, "PATCH", `/v1/secrets/vaults/${other.id}`, { name: "produção" })).status).toBe(409);
    const renamed = await send<SecretVaultView>(owner, "PATCH", `/v1/secrets/vaults/${vault.id}`, { name: "PRODUÇÃO" });
    expect(renamed.data.name).toBe("PRODUÇÃO");
    expect((await createVault(await signUp("Same Name"), "Produção")).status).toBe(201);
  });

  test("only an empty vault is deleted", async () => {
    const vault = await vaultFor([{ roleId: "member", level: "use" }]);
    const item = await itemIn(vault.id);
    expect((await send(owner, "DELETE", `/v1/secrets/vaults/${vault.id}`)).status).toBe(409);
    await send(owner, "DELETE", `/v1/secrets/${item.id}`);
    expect((await send(owner, "DELETE", `/v1/secrets/vaults/${vault.id}`)).status).toBe(200);
    expect(db.query("SELECT 1 FROM secret_vault_roles WHERE vault_id = ?").get(vault.id)).toBeNull();
  });
});

describe("role escalation", () => {
  test("nobody assigns a role with more vault access than their own", async () => {
    const strong = await newRole("Strong", []);
    const target = await joinTeam(owner, "Escalation Target", "viewer");
    const targetId = await memberIdOf(owner, target);
    await vaultFor([
      { roleId: strong.id, level: "edit" },
      { roleId: managerRole.id, level: "use" },
    ]);
    expect((await invite(manager, strong.id)).response.status).toBe(403);
    expect((await changeRole(manager, targetId, strong.id)).status).toBe(403);
    expect((await send(manager, "PATCH", `/v1/organizations/roles/${strong.id}`, { name: unique("X") })).status).toBe(
      403,
    );
    expect((await send(manager, "DELETE", `/v1/organizations/roles/${strong.id}`)).status).toBe(403);
    expect((await changeRole(owner, targetId, strong.id)).status).toBe(200);
    expect((await changeRole(manager, targetId, "viewer")).status).toBe(403);
  });

  test("a use role is also out of reach for who has no access, and within reach for the same level", async () => {
    const reader = await newRole("Reader", []);
    const vault = await vaultFor([{ roleId: reader.id, level: "use" }]);
    expect((await invite(manager, reader.id)).response.status).toBe(403);
    const access = [
      { roleId: reader.id, level: "use" },
      { roleId: managerRole.id, level: "use" },
    ];
    expect((await send(owner, "PATCH", `/v1/secrets/vaults/${vault.id}`, { access })).status).toBe(200);
    expect((await invite(manager, reader.id)).response.status).toBe(201);
  });

  test("deleting a role is refused when the fallback role reaches more, and removes its rows", async () => {
    const plain = await newRole("Plain", []);
    const holder = await joinTeam(owner, "Plain Holder", plain.id);
    const vault = await vaultFor([{ roleId: "member", level: "edit" }]);
    expect((await send(manager, "DELETE", `/v1/organizations/roles/${plain.id}`)).status).toBe(403);
    const access = [{ roleId: plain.id, level: "edit" }];
    await send(owner, "PATCH", `/v1/secrets/vaults/${vault.id}`, { access });
    expect((await vaultsOf(holder)).vaults.map(({ id }) => id)).toContain(vault.id);
    expect((await send(owner, "DELETE", `/v1/organizations/roles/${plain.id}`)).status).toBe(200);
    expect(db.query("SELECT 1 FROM secret_vault_roles WHERE role_id = ?").get(plain.id)).toBeNull();
    expect((await vaultsOf(holder)).vaults.map(({ id }) => id)).not.toContain(vault.id);
  });

  test("an invite stops working when its author loses the vault", async () => {
    const reader = await newRole("Invited", []);
    const access = [
      { roleId: reader.id, level: "use" as const },
      { roleId: managerRole.id, level: "use" as const },
    ];
    const vault = await vaultFor(access);
    const { data } = await invite(manager, reader.id);
    await send(owner, "PATCH", `/v1/secrets/vaults/${vault.id}`, { access: access.slice(0, 1) });
    const guest = await signUp("Late Guest");
    const accepted = await accept(guest, tokenOf(data.link));
    expect(accepted.ok).toBe(false);
  });
});

describe("items", () => {
  test("fields keep their order, are replaced one by one and never come back with values", async () => {
    const vault = await vaultFor();
    const item = await itemIn(vault.id, owner, {
      type: "env",
      fields: [
        { name: "ZED", value: "value-z" },
        { name: "ALPHA", value: "value-a" },
      ],
    });
    expect(item).toMatchObject({ type: "env", fieldNames: ["ZED", "ALPHA"], approval: "never" });
    const path = `/v1/secrets/${item.id}`;
    const patched = await send<SecretView>(owner, "PATCH", path, {
      fields: [{ name: "ALPHA" }, { name: "NEW", value: "value-n" }],
    });
    expect(patched.data.fieldNames).toEqual(["ALPHA", "NEW"]);
    expect(JSON.stringify(patched)).not.toContain("value-");
    const refused = [
      { fields: [{ name: "MISSING" }] },
      {
        fields: [
          { name: "A", value: "1" },
          { name: "A", value: "2" },
        ],
      },
      { fields: [{ name: "1A", value: "1" }] },
      { fields: [] },
      { value: "single" },
      { type: "key" },
      { value: "single", fields: [{ name: "ALPHA" }] },
    ];
    for (const json of refused) expect((await send(owner, "PATCH", path, json)).status).toBe(400);
    const single = await itemIn(null);
    const wrong = await send(owner, "PATCH", `/v1/secrets/${single.id}`, { fields: [{ name: "A", value: "1" }] });
    expect(wrong.status).toBe(400);
  });

  test("the total size counts the stored values that are kept", async () => {
    const big = "x".repeat(10_000);
    const names = ["A", "B", "C", "D", "E"];
    const item = await itemIn(null, owner, { type: "env", fields: names.map((name) => ({ name, value: big })) });
    const fields = [...names.map((name) => ({ name })), { name: "F", value: "1" }];
    expect((await send(owner, "PATCH", `/v1/secrets/${item.id}`, { fields })).status).toBe(400);
  });

  test("a type only accepts its own content", async () => {
    for (const json of [
      { type: "env", value: "x" },
      { type: "key", fields: [{ name: "A", value: "1" }] },
      { type: "other", value: "x" },
    ])
      expect((await createItem(owner, { name: unique("wrong"), ...json })).status).toBe(400);
  });

  test("names clash per vault, also when moving", async () => {
    const [first, second] = [await vaultFor(), await vaultFor()];
    const name = unique("shared-name");
    const inFirst = await itemIn(first.id, owner, { name });
    await itemIn(second.id, owner, { name });
    await itemIn(null, owner, { name });
    expect((await createItem(admin, { name, vaultId: first.id })).status).toBe(409);
    const path = `/v1/secrets/${inFirst.id}`;
    expect((await send(owner, "PATCH", path, { vaultId: second.id })).status).toBe(409);
    expect((await send(owner, "PATCH", path, { vaultId: null })).status).toBe(409);
    const moved = await send<SecretView>(owner, "PATCH", path, { vaultId: second.id, name: unique("free") });
    expect(moved.data).toMatchObject({ vaultId: second.id, vaultName: second.name });
  });

  test("moving needs edit on both sides", async () => {
    const editable = await vaultFor([{ roleId: "member", level: "edit" }]);
    const usable = await vaultFor([{ roleId: "member", level: "use" }]);
    const hidden = await vaultFor();
    const item = await itemIn(editable.id, member);
    const path = `/v1/secrets/${item.id}`;
    expect((await send(member, "PATCH", path, { vaultId: usable.id })).status).toBe(403);
    expect((await send(member, "PATCH", path, { vaultId: hidden.id })).status).toBe(404);
    const locked = await itemIn(usable.id);
    expect((await send(member, "PATCH", `/v1/secrets/${locked.id}`, { vaultId: editable.id })).status).toBe(403);
    expect((await send(member, "PATCH", path, { vaultId: null })).status).toBe(200);
  });

  test("moving to personal makes the actor the owner and removes other people's grants", async () => {
    const vault = await vaultFor([{ roleId: "member", level: "edit" }]);
    const ownerKey = await createApiKey(owner, "move-owner");
    const memberKey = await createApiKey(member, "move-member");
    const item = await itemIn(vault.id, owner, { apiKeyIds: [ownerKey.id] });
    const path = `/v1/secrets/${item.id}`;
    await send(member, "PATCH", path, { apiKeyIds: [memberKey.id] });
    const moved = await send<SecretView>(member, "PATCH", path, { vaultId: null });
    expect(moved.data).toMatchObject({ vaultId: null, ownerId: member.userId, apiKeyIds: [memberKey.id] });
    expect((await send(owner, "GET", path)).status).toBe(404);
    expect(db.query("SELECT api_key_id FROM user_secret_grants WHERE secret_id = ?").values(item.id)).toEqual([
      [memberKey.id],
    ]);
  });

  test("everyone sees and changes only the grants of their own keys", async () => {
    const vault = await vaultFor([{ roleId: "viewer", level: "use" }]);
    const ownerKey = await createApiKey(owner, "grant-owner");
    const viewer = await joinTeam(owner, "Grant Viewer");
    const viewerKey = await createApiKey(viewer, "grant-viewer");
    expect((await changeRole(owner, await memberIdOf(owner, viewer), "viewer")).status).toBe(200);
    const item = await itemIn(vault.id, owner, { apiKeyIds: [ownerKey.id] });
    const path = `/v1/secrets/${item.id}`;
    expect((await send<SecretView>(viewer, "GET", path)).data.apiKeyIds).toEqual([]);
    const granted = await send<SecretView>(viewer, "PATCH", path, { apiKeyIds: [viewerKey.id] });
    expect(granted.status).toBe(200);
    expect(granted.data).toMatchObject({ apiKeyIds: [viewerKey.id], updatedAt: item.updatedAt });
    expect((await send(viewer, "PATCH", path, { apiKeyIds: [ownerKey.id] })).status).toBe(400);
    expect((await send<SecretView>(owner, "GET", path)).data.apiKeyIds).toEqual([ownerKey.id]);
    await send(owner, "PATCH", path, { apiKeyIds: [] });
    expect((await send<SecretView>(viewer, "GET", path)).data.apiKeyIds).toEqual([viewerKey.id]);
  });

  test("the list groups by vault, personal first, and keeps the order across pages", async () => {
    const account = await signUp("Vault Order");
    const zebra = (await createVault(account, "Zebra")).data;
    const alpha = (await createVault(account, "alpha")).data;
    const beta = (await createVault(account, "Beta")).data;
    const items: [string, string | null][] = [
      ["a", zebra.id],
      ["d", null],
      ["b", beta.id],
      ["z", alpha.id],
      ["c", null],
      ["a", alpha.id],
    ];
    for (const [name, vaultId] of items) await createItem(account, { name, vaultId });
    const place = ({ vaultName, name }: SecretView) => `${vaultName ?? "personal"}/${name}`;
    const expected = ["personal/c", "personal/d", "alpha/a", "alpha/z", "Beta/b", "Zebra/a"];
    expect((await itemsOf(account, "")).items.map(place)).toEqual(expected);
    const paged: string[] = [];
    for (let cursor: number | null = 0; cursor !== null; ) {
      const page: Page<SecretView> = await itemsOf(account, `?limit=2&cursor=${cursor}`);
      paged.push(...page.items.map(place));
      cursor = page.nextCursor;
    }
    expect(paged).toEqual(expected);
  });

  test("the list filters, searches and pages on the server", async () => {
    const account = await signUp("Vault Pager");
    const vault = (await createVault(account, "Paged")).data;
    await createItem(account, { name: "b_item", vaultId: vault.id });
    await createItem(account, { name: "a-item" });
    await createItem(account, { name: "c-item", type: "env", fields: [{ name: "STRIPE_KEY", value: "needle" }] });
    const names = async (search: string) => (await itemsOf(account, search)).items.map(({ name }) => name);
    expect(await names("")).toEqual(["a-item", "c-item", "b_item"]);
    expect(await names("?vault=personal")).toEqual(["a-item", "c-item"]);
    expect(await names(`?vault=${vault.id}`)).toEqual(["b_item"]);
    expect(await names("?type=env")).toEqual(["c-item"]);
    expect(await names("?q=stripe")).toEqual(["c-item"]);
    expect(await names("?q=needle")).toEqual([]);
    expect(await names("?q=_")).toEqual(["c-item", "b_item"]);
    expect(await itemsOf(account, "?limit=2")).toMatchObject({ total: 3, nextCursor: 2 });
    expect(await itemsOf(account, "?limit=2&cursor=2")).toMatchObject({ total: 3, nextCursor: null });
  });
});

describe("leaving and deleting", () => {
  test("a leaving member keeps shared items in the vault and takes the personal ones", async () => {
    const leaver = await joinTeam(owner, "Vault Leaver");
    const vault = await vaultFor([{ roleId: "member", level: "edit" }]);
    const key = await createApiKey(leaver, "leaver");
    const ownerKey = await createApiKey(owner, "stays");
    const shared = await itemIn(vault.id, leaver, { apiKeyIds: [key.id] });
    const personal = await itemIn(null, leaver, { apiKeyIds: [key.id] });
    await send(owner, "PATCH", `/v1/secrets/${shared.id}`, { apiKeyIds: [ownerKey.id] });
    await send(owner, "DELETE", `/v1/organizations/members/${await memberIdOf(owner, leaver)}`);
    expect((await send<SecretView>(owner, "GET", `/v1/secrets/${shared.id}`)).data.apiKeyIds).toEqual([ownerKey.id]);
    expect(db.query("SELECT 1 FROM user_secrets WHERE id = ?").get(personal.id)).toBeNull();
    expect(db.query("SELECT 1 FROM user_secret_grants WHERE api_key_id = ?").get(key.id)).toBeNull();
  });

  test("deleting the organization removes vaults, access and items", async () => {
    const founder = await signUp("Vault Founder");
    const slug = `vault-team-${crypto.randomUUID().slice(0, 8)}`;
    const { data } = await send<{ id: string }>(founder, "POST", "/v1/organizations", { name: "Vault Team", slug });
    await send(founder, "POST", "/v1/organizations/active", { organizationId: data.id });
    const vault = (await createVault(founder, "Team", [{ roleId: "member", level: "use" }])).data;
    await createItem(founder, { name: "team-item", vaultId: vault.id });
    const rows = () =>
      ["secret_vaults", "secret_vault_roles", "user_secrets"].map(
        (table) => db.query(`SELECT 1 FROM ${table} WHERE organization_id = ?`).all(data.id).length,
      );
    expect(rows()).toEqual([1, 1, 1]);
    expect((await send(founder, "DELETE", `/v1/organizations/${data.id}`)).status).toBe(200);
    expect(rows()).toEqual([0, 0, 0]);
  });
});
