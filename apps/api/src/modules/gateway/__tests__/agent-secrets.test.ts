import { beforeAll, expect, spyOn, test } from "bun:test";
import type { Page, SecretView } from "@runelay/shared";
import { db } from "@/db/connection";
import { runCode } from "@/modules/gateway/services/execute.service";
import { createApiKey, resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import { ask, protect } from "../../../../test/protection-helpers";
import { changeRole, joinTeam, memberIdOf } from "../../../../test/team-helpers";
import { approve, createVault, IMPATIENT, itemsOf, readAs } from "../../../../test/vault-helpers";

const VALUE = "agent-made-9b7e";

type Outcome = { data: unknown; error: { code: string; message: string } | null };

let owner: TestAccount & { keyId: string };
let member: TestAccount & { keyId: string };
let sequence = 0;

const nextName = () => {
  sequence += 1;
  return `agent-${sequence}`;
};

const save = async (
  account: TestAccount & { keyId: string | null },
  args: Record<string, unknown>,
  allowWrites = true,
): Promise<Outcome> => {
  const caller = { organizationId: account.organizationId, apiKeyId: account.keyId, viewerId: account.userId };
  const code = `return await runelay.create_secret(${JSON.stringify(args)});`;
  const output = await runCode(caller, code, { allowWrites, secretWait: IMPATIENT });
  return output.data?.result as Outcome;
};

const find = async (account: TestAccount, name: string) =>
  ((await itemsOf(account)) as Page<SecretView>).items.find((secret) => secret.name === name);

beforeAll(async () => {
  resetDatabase();
  const account = await signUp("Agent owner");
  owner = { ...account, keyId: (await createApiKey(account, "writer")).id };
  const joined = await joinTeam(account, "Agent member");
  member = { ...joined, keyId: (await createApiKey(joined, "member-writer")).id };
});

test("saves for the owner of the key, granted to that key alone and asking once an hour", async () => {
  const name = nextName();
  const saved = await save(owner, { name, value: VALUE });
  expect(saved).toEqual({ data: { name, vault: "personal", type: "key" }, error: null });
  expect(await find(owner, name)).toMatchObject({ approval: "hour", apiKeyIds: [owner.keyId], vaultId: null });
  const read = await readAs(owner, owner.keyId, { name });
  expect(read.error?.code).toBe("APPROVAL_REQUIRED");
  await approve(owner, read.error?.details?.requestId ?? "");
  expect((await readAs(owner, owner.keyId, { name })).data?.value).toBe(VALUE);
});

test("saves several fields and works with the account protected", async () => {
  const account = await signUp("Guarded");
  const keyId = (await createApiKey(account)).id;
  await protect(account);
  const name = nextName();
  const fields = [{ name: "TOKEN", value: VALUE }];
  const saved = await save({ ...account, keyId }, { name, type: "env", fields });
  expect(saved.data).toEqual({ name, vault: "personal", type: "env" });
  expect((await find(account, name))?.fieldNames).toEqual(["TOKEN"]);
});

test("only runs inside execute_write and only creates", async () => {
  const name = nextName();
  expect((await save(owner, { name, value: VALUE }, false)).error?.code).toBe("FORBIDDEN");
  expect(await find(owner, name)).toBeUndefined();
  await save(owner, { name, value: VALUE });
  const again = await save(owner, { name, value: "replacement" });
  expect(again.error?.code).toBe("ALREADY_EXISTS");
  await approve(owner, (await readAs(owner, owner.keyId, { name })).error?.details?.requestId ?? "");
  expect((await readAs(owner, owner.keyId, { name })).data?.value).toBe(VALUE);
});

test("a shared vault needs edit, and use looks the same as no vault", async () => {
  await createVault(owner, "Editable", [{ roleId: "member", level: "edit" }]);
  await createVault(owner, "Usable", [{ roleId: "member", level: "use" }]);
  await createVault(owner, "Hidden");
  const name = nextName();
  const saved = await save(member, { name, value: VALUE, vault: "editable" });
  expect(saved.data).toEqual({ name, vault: "Editable", type: "key" });
  const refused = await Promise.all(
    ["Usable", "Hidden", "Missing"].map((vault) => save(member, { name: nextName(), value: VALUE, vault })),
  );
  expect(refused.map(({ error }) => error?.code)).toEqual(Array(3).fill("SECRET_VAULT_NOT_FOUND"));
  expect(new Set(refused.map(({ error }) => error?.message)).size).toBe(1);
});

test("refuses a key without owner, no key and the read-only role", async () => {
  const orphan = await createApiKey(owner, "orphan");
  db.query("DELETE FROM api_key_owners WHERE key_id = ?").run(orphan.id);
  for (const keyId of [orphan.id, null])
    expect((await save({ ...owner, keyId }, { name: nextName(), value: VALUE })).error?.code).toBe("FORBIDDEN");
  const joined = await joinTeam(owner, "Viewer");
  const keyId = (await createApiKey(joined)).id;
  await changeRole(owner, await memberIdOf(owner, joined), "viewer");
  expect((await save({ ...joined, keyId }, { name: nextName(), value: VALUE })).error?.code).toBe("FORBIDDEN");
});

test("an agent cannot choose the approval, the keys or reach protection", async () => {
  for (const extra of [{ approval: "never" }, { apiKeyIds: [] }, { vaultId: "x" }])
    expect((await save(owner, { name: nextName(), value: VALUE, ...extra })).error?.code).toBe("INVALID_INPUT");
  const caller = { organizationId: owner.organizationId, apiKeyId: owner.keyId, viewerId: owner.userId };
  const methods = ["update_secret", "delete_secret", "reveal_secret", "approve_secret", "unlock", "create_vault"];
  for (const method of methods) {
    const output = await runCode(caller, `return await runelay.${method}({});`, { allowWrites: true });
    expect(JSON.stringify(output)).not.toContain('"error":null,"data":{"');
    expect((output.data?.result as Outcome | undefined)?.error ?? output.error).toBeTruthy();
  }
});

test("the value never reaches tool_calls, logs, errors or stored approvals", async () => {
  const spies = (["log", "error", "warn"] as const).map((level) => spyOn(console, level).mockImplementation(() => {}));
  try {
    const policy = await ask(owner, "POST", "/v1/policies", {
      name: "Ask before saving",
      source: "runelay",
      tool: "create_secret",
      action: "approve",
    });
    expect(policy.status).toBe(201);
    const name = nextName();
    const fields = [{ name: "TOKEN", value: VALUE }];
    const results = [
      await save(owner, { name, type: "env", fields }),
      await save(owner, { name, type: "env", value: VALUE }),
      await save(owner, { name, value: VALUE, [VALUE]: VALUE }),
      await save(owner, { name, value: { [VALUE]: VALUE } }),
      await save(owner, { name, type: "env", fields: { TOKEN: VALUE } }),
      await save(owner, { name: "Bad Name", value: VALUE }),
      await save(owner, { name, value: VALUE, vault: "Missing" }),
    ];
    expect(results.map(({ error }) => error?.code)).toEqual([
      "APPROVAL_REQUIRED",
      ...Array(5).fill("INVALID_INPUT"),
      "SECRET_VAULT_NOT_FOUND",
    ]);
    expect(JSON.stringify(results)).not.toContain(VALUE);
    const approvals = db.query<{ id: string; args: string }, []>("SELECT id, args FROM tool_approvals").all();
    expect(approvals.map(({ args }) => JSON.parse(args))).toEqual([{ type: "env", vault: "personal" }]);
    const decided = await ask(owner, "POST", `/v1/approvals/${approvals[0]?.id}/approve`, {});
    expect(decided.status).toBe(200);
    const swapped = [{ name: "TOKEN", value: `${VALUE}-other` }];
    expect((await save(owner, { name, type: "env", fields: swapped })).error?.code).toBe("APPROVAL_REQUIRED");
    expect((await save(owner, { name: nextName(), type: "env", fields })).error?.code).toBe("APPROVAL_REQUIRED");
    expect((await save(owner, { name, type: "env", fields })).error).toBeNull();
    const shared = await createVault(owner, "Approvals", []);
    expect(shared.status).toBe(201);
    const sharedName = nextName();
    await save(owner, { name: sharedName, type: "env", fields, vault: "Approvals" });
    const last = db.query<{ args: string }, []>("SELECT args FROM tool_approvals ORDER BY rowid DESC LIMIT 1").get();
    expect(JSON.parse(last?.args ?? "")).toEqual({
      name: sharedName,
      type: "env",
      vault: "Approvals",
      fields: ["TOKEN"],
    });
    const tables = db.query<{ name: string }, []>("SELECT name FROM sqlite_master WHERE type = 'table'").all();
    for (const table of tables)
      expect(JSON.stringify(db.query(`SELECT * FROM "${table.name}"`).all())).not.toContain(VALUE);
    expect(JSON.stringify(spies.flatMap((spy) => spy.mock.calls))).not.toContain(VALUE);
    const calls = db.query<{ owner: string }, [string]>(
      "SELECT private_owner_id AS owner FROM tool_calls WHERE tool = ?",
    );
    expect(new Set(calls.all(`create_secret:${name}`).map((row) => row.owner))).toEqual(new Set([owner.userId]));
    await ask(owner, "DELETE", `/v1/policies/${(policy.data as { id: string }).id}`);
  } finally {
    for (const spy of spies) spy.mockRestore();
  }
});

test("a deny policy blocks saving", async () => {
  const policy = await ask<{ id: string }>(owner, "POST", "/v1/policies", {
    name: "No saving",
    source: "runelay",
    tool: "create_secret",
    action: "deny",
  });
  const name = nextName();
  expect((await save(owner, { name, value: VALUE })).error?.code).toBe("FORBIDDEN");
  expect(await find(owner, name)).toBeUndefined();
  await ask(owner, "DELETE", `/v1/policies/${policy.data.id}`);
});
