import { beforeAll, describe, expect, spyOn, test } from "bun:test";
import {
  type CliAuthStartView,
  ok,
  type ProtectionTokenView,
  type SecretRequestView,
  type SecretVaultView,
  type SecretView,
  type SourceView,
} from "@runelay/shared";
import { db } from "@/db/connection";
import * as mcpClient from "@/modules/connectors/clients/mcp.client";
import { startMcpUpstream } from "../../../../test/gateway-helpers";
import { call, createApiKey, resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import {
  ask,
  challengeFor,
  enroll,
  type Guarded,
  newDevice,
  protect,
  secondSession,
  signChallenge,
  unlocked,
} from "../../../../test/protection-helpers";
import { withEnv } from "../../../../test/sources-helpers";
import { createRole, joinTeam, memberIdOf } from "../../../../test/team-helpers";
import { IMPATIENT, PATIENT, readAs, requestStatus } from "../../../../test/vault-helpers";

let owner: Guarded;
let keyId: string;
let otherKeyId: string;
let sequence = 0;

const locked = (outcome: { status: number; error: { code: string } | null }) =>
  expect([outcome.status, outcome.error?.code]).toEqual([403, "UNLOCK_REQUIRED"]);

const item = async (json: Record<string, unknown> = {}, account: TestAccount = owner) => {
  sequence += 1;
  const created = await ask<SecretView>(account, "POST", "/v1/secrets", {
    name: `gate-${sequence}`,
    value: "gate-value",
    approval: "always",
    apiKeyIds: [],
    ...json,
  });
  expect(created.status).toBe(201);
  return created.data;
};

const patch = (id: string, json: object, token?: string, account: TestAccount = owner) =>
  ask<SecretView>(account, "PATCH", `/v1/secrets/${id}`, json, token);

const requestRead = async (name: string) => {
  const outcome = await readAs(owner, keyId, { name });
  expect(outcome.error?.code).toBe("APPROVAL_REQUIRED");
  return outcome.error?.details?.requestId ?? "";
};

const approve = (account: TestAccount, id: string, json?: object, token?: string) =>
  ask<SecretRequestView>(account, "POST", `/v1/secrets/requests/${id}/approve`, json, token);

const vault = async (access: SecretVaultView["access"], token?: string) => {
  sequence += 1;
  return ask<SecretVaultView>(
    owner,
    "POST",
    "/v1/secrets/vaults",
    { name: `Gate ${sequence}`, color: "blue", access },
    token,
  );
};

beforeAll(async () => {
  resetDatabase();
  const account = await signUp("Gate owner");
  keyId = (await createApiKey(account, "gate-agent")).id;
  otherKeyId = (await createApiKey(account, "gate-other")).id;
  owner = await protect(account);
});

describe("approving a read", () => {
  test("a stolen cookie cannot approve, but can deny", async () => {
    const secret = await item({ apiKeyIds: [keyId] });
    const id = await requestRead(secret.name);
    locked(await approve(owner, id));
    locked(await approve(owner, id, {}));
    locked(await approve(await secondSession(owner), id, {}, await unlocked(owner)));
    expect(requestStatus(id)).toBe("pending");
    expect((await approve(owner, id, {}, await unlocked(owner))).data.status).toBe("approved");
    expect((await readAs(owner, keyId, { name: secret.name })).data?.value).toBe("gate-value");
    const denied = await item({ apiKeyIds: [keyId] });
    const deny = await ask(owner, "POST", `/v1/secrets/requests/${await requestRead(denied.name)}/deny`);
    expect(deny.status).toBe(200);
  });

  test("a device signs exactly the fields the server filled", async () => {
    const { device } = await enroll(owner, await unlocked(owner));
    const secret = await item({ apiKeyIds: [keyId] });
    const id = await requestRead(secret.name);
    const list = await ask<{ items: SecretRequestView[] }>(owner, "GET", "/v1/secrets/requests");
    const detail = await ask<SecretRequestView>(owner, "GET", `/v1/secrets/requests/${id}`);
    expect(detail.data).toMatchObject({ id, secretName: secret.name, apiKeyName: "gate-agent", approval: "always" });
    expect(list.data.items.find((item) => item.id === id)).toEqual(detail.data);
    const { data } = await challengeFor(owner, { action: "approve", requestId: id });
    expect(JSON.stringify([list.data, detail.data, data])).not.toContain("gate-value");
    expect(requestStatus(id)).toBe("pending");
    expect(data.fields).toEqual([
      { name: "secret", value: secret.name },
      { name: "vault", value: "personal" },
      { name: "key", value: "gate-agent" },
      { name: "keyPrefix", value: expect.stringMatching(/^rnl_/) },
      { name: "mode", value: "always" },
    ]);
    const refused = [
      signChallenge(newDevice(), data),
      signChallenge(device, { ...data, origin: "https://evil.example" }),
      signChallenge(device, { ...data, fields: [{ name: "secret", value: "harmless" }, ...data.fields.slice(1)] }),
    ];
    for (const proof of refused) expect((await approve(owner, id, proof)).error?.code).toBe("PROTECTION_PROOF_INVALID");
    const proof = signChallenge(device, data);
    expect((await approve(await secondSession(owner), id, proof)).error?.code).toBe("PROTECTION_PROOF_INVALID");
    expect((await approve(owner, id, proof)).data.status).toBe("approved");
    const again = await item({ apiKeyIds: [keyId] });
    const next = await requestRead(again.name);
    expect((await approve(owner, next, proof)).error?.code).toBe("PROTECTION_PROOF_INVALID");
    expect(requestStatus(next)).toBe("pending");
  });

  test("a challenge stops working when what it shows changed, expired or belongs to another request", async () => {
    const { device } = await enroll(owner, await unlocked(owner));
    const secret = await item({ apiKeyIds: [keyId] });
    const id = await requestRead(secret.name);
    const challenge = await challengeFor(owner, { action: "approve", requestId: id });
    const proof = signChallenge(device, challenge.data);
    const other = await item({ apiKeyIds: [keyId] });
    const otherId = await requestRead(other.name);
    expect((await approve(owner, otherId, proof)).error?.code).toBe("PROTECTION_PROOF_INVALID");
    const unlock = await challengeFor(owner, { action: "unlock" });
    expect((await approve(owner, id, signChallenge(device, unlock.data))).error?.code).toBe("PROTECTION_PROOF_INVALID");
    db.query("UPDATE apikey SET name = 'renamed' WHERE id = ?").run(keyId);
    expect((await approve(owner, id, proof)).error?.code).toBe("PROTECTION_PROOF_INVALID");
    db.query("UPDATE apikey SET name = 'gate-agent' WHERE id = ?").run(keyId);
    db.query("UPDATE protection_challenges SET expires_at = '2020-01-01T00:00:00.000Z'").run();
    expect((await approve(owner, id, proof)).error?.code).toBe("PROTECTION_PROOF_INVALID");
    expect(requestStatus(id)).toBe("pending");
  });

  test("another user cannot open a challenge for the request, nor a closed one", async () => {
    const secret = await item({ apiKeyIds: [keyId] });
    const id = await requestRead(secret.name);
    const stranger = await signUp("Stranger");
    expect((await challengeFor(stranger, { action: "approve", requestId: id })).status).toBe(404);
    await ask(owner, "POST", `/v1/secrets/requests/${id}/deny`);
    expect((await challengeFor(owner, { action: "approve", requestId: id })).error?.code).toBe("CONFLICT");
  });

  test("an unprotected user approves as before, and a signature without a device is refused", async () => {
    const plain = await signUp("Plain");
    const plainKey = (await createApiKey(plain)).id;
    const secret = await item({ apiKeyIds: [plainKey] }, plain);
    const outcome = await readAs(plain, plainKey, { name: secret.name });
    const id = outcome.error?.details?.requestId ?? "";
    const { data } = await challengeFor(plain, { action: "approve", requestId: id });
    const forged = await approve(plain, id, signChallenge(newDevice(), data));
    expect(forged.error?.code).toBe("PROTECTION_PROOF_INVALID");
    expect((await approve(plain, id, { challengeId: 1 })).error?.code).toBe("INVALID_INPUT");
    expect((await approve(plain, id)).data.status).toBe("approved");
  });

  test("revoking a device drops the live approvals", async () => {
    const token = await unlocked(owner);
    const { added } = await enroll(owner, token);
    const secret = await item({ apiKeyIds: [keyId], approval: "hour" });
    const id = await requestRead(secret.name);
    await approve(owner, id, {}, await unlocked(owner));
    expect(requestStatus(id)).toBe("approved");
    const deviceId = added.data.protection.devices.at(-1)?.id;
    expect(
      (await ask(owner, "DELETE", `/v1/protection/devices/${deviceId}`, undefined, await unlocked(owner))).status,
    ).toBe(200);
    expect(requestStatus(id)).toBe("expired");
    expect((await readAs(owner, keyId, { name: secret.name })).error?.code).toBe("APPROVAL_REQUIRED");
  });
});

describe("where the secret goes", () => {
  test("the approval names the host and does not cover another one or a plain read", async () => {
    const restore = withEnv("RUNELAY_ALLOW_PRIVATE_URLS", true);
    const [first, second] = [startMcpUpstream(), startMcpUpstream()];
    try {
      const secret = await item({ apiKeyIds: [keyId], approval: "hour" });
      const connect = (upstream: typeof first, wait = IMPATIENT) => {
        sequence += 1;
        const args = {
          name: `gate_${sequence}`,
          kind: "mcp",
          url: upstream.url("/mcp"),
          secretHeaders: { "x-upstream": { secret: secret.name } },
        };
        return readAs(owner, keyId, args as unknown as Record<string, string>, wait, "add_connection");
      };
      const id = (await connect(first)).error?.details?.requestId ?? "";
      const { data } = await challengeFor(owner, { action: "approve", requestId: id });
      expect(data.fields.at(-1)).toEqual({ name: "destination", value: new URL(first.url("/")).host });
      await approve(owner, id, {}, await unlocked(owner));
      expect((await connect(first, PATIENT)).error).toBeNull();
      const elsewhere = (await connect(second)).error;
      expect(elsewhere?.code).toBe("APPROVAL_REQUIRED");
      expect(elsewhere?.details?.requestId).not.toBe(id);
      const read = await requestRead(secret.name);
      await approve(owner, read, {}, await unlocked(owner));
      expect((await connect(second)).error).toBeNull();
    } finally {
      first.server.stop(true);
      second.server.stop(true);
      restore();
    }
  });
});

describe("changing a secret", () => {
  test("loosening the approval needs the unlock and tightening does not", async () => {
    const secret = await item({ approval: "always" });
    locked(await patch(secret.id, { approval: "hour" }));
    locked(await patch(secret.id, { approval: "never" }));
    expect((await patch(secret.id, { approval: "hour" }, await unlocked(owner))).status).toBe(200);
    locked(await patch(secret.id, { approval: "never" }));
    expect((await patch(secret.id, { approval: "always" })).status).toBe(200);
  });

  test("adding a key needs the unlock, removing and replacing the value do not", async () => {
    const secret = await item({ apiKeyIds: [keyId] });
    locked(await patch(secret.id, { apiKeyIds: [keyId, otherKeyId] }));
    locked(await patch(secret.id, { apiKeyIds: [otherKeyId] }));
    expect((await patch(secret.id, { value: "new-value" })).status).toBe(200);
    expect((await patch(secret.id, { apiKeyIds: [] })).status).toBe(200);
    locked(await patch(secret.id, { apiKeyIds: [keyId] }));
    expect((await patch(secret.id, { apiKeyIds: [keyId] }, await unlocked(owner))).status).toBe(200);
    expect((await ask(owner, "DELETE", `/v1/secrets/${secret.id}`)).status).toBe(200);
  });

  test("renaming needs the unlock only while someone can read it", async () => {
    const free = await item();
    expect((await patch(free.id, { name: `${free.name}-b` })).status).toBe(200);
    const granted = await item({ apiKeyIds: [keyId] });
    locked(await patch(granted.id, { name: `${granted.name}-b` }));
    locked(await patch(granted.id, { name: `${granted.name}-b`, apiKeyIds: [] }));
    db.query("DELETE FROM user_secret_grants WHERE secret_id = ?").run(granted.id);
    expect((await patch(granted.id, { name: `${granted.name}-b` })).status).toBe(200);
  });

  test("moving needs the unlock", async () => {
    const { data } = await vault([]);
    const secret = await item();
    locked(await patch(secret.id, { vaultId: data.id }));
    expect((await patch(secret.id, { vaultId: data.id }, await unlocked(owner))).status).toBe(200);
    locked(await patch(secret.id, { vaultId: null }));
  });

  test("a combined change is judged as a whole and changes nothing when refused", async () => {
    const secret = await item({ approval: "hour" });
    locked(await patch(secret.id, { value: "sneaky", approval: "never" }));
    locked(await patch(secret.id, { approval: "always", apiKeyIds: [keyId] }));
    const { data } = await ask<SecretView>(owner, "GET", `/v1/secrets/${secret.id}`);
    expect(data).toEqual(secret);
    const shown = await ask(owner, "POST", `/v1/secrets/${secret.id}/reveal`, {}, await unlocked(owner));
    expect(shown.data).toEqual({ value: "gate-value" });
  });

  test("a token from another session does not open a change", async () => {
    const secret = await item({ approval: "always" });
    const token = await unlocked(await secondSession(owner));
    locked(await patch(secret.id, { approval: "never" }, token));
  });

  test("users without protection keep working", async () => {
    const plain = await signUp("Plain");
    const secret = await item({}, plain);
    expect((await patch(secret.id, { approval: "never", name: "renamed" }, undefined, plain)).status).toBe(200);
  });
});

describe("vaults and roles", () => {
  test("opening or raising a vault for a role needs the unlock", async () => {
    locked(await vault([{ roleId: "member", level: "use" }]));
    const created = await vault([]);
    expect(created.status).toBe(201);
    const path = `/v1/secrets/vaults/${created.data.id}`;
    const update = (access: SecretVaultView["access"], token?: string) =>
      ask(owner, "PATCH", path, { access, color: "red" }, token);
    locked(await update([{ roleId: "member", level: "use" }]));
    const token = await unlocked(owner);
    expect((await update([{ roleId: "member", level: "use" }], token)).status).toBe(200);
    locked(await update([{ roleId: "member", level: "edit" }]));
    expect((await update([{ roleId: "member", level: "edit" }], await unlocked(owner))).status).toBe(200);
    expect((await update([{ roleId: "member", level: "use" }])).status).toBe(200);
    expect((await update([])).status).toBe(200);
    expect((await ask(owner, "PATCH", path, { name: "Free rename" })).status).toBe(200);
  });

  test("giving a role with vault access needs the unlock", async () => {
    const role = (await createRole(owner, "Vault people", [])).data;
    const spare = (await createRole(owner, "Spare", [])).data;
    const guest = await joinTeam(owner, "Guest", spare.id);
    const memberId = await memberIdOf(owner, guest);
    const assign = (id: string, token?: string) =>
      ask(owner, "PATCH", `/v1/organizations/members/${memberId}`, { role: id }, token);
    const invite = (id: string, token?: string) =>
      ask(owner, "POST", "/v1/organizations/invitations", { role: id }, token);
    expect((await assign(role.id)).status).toBe(200);
    expect((await assign(spare.id)).status).toBe(200);
    const token = await unlocked(owner);
    const access: SecretVaultView["access"] = [
      { roleId: role.id, level: "use" },
      { roleId: "member", level: "use" },
    ];
    expect((await vault(access, token)).status).toBe(201);
    for (const id of [role.id, "admin"]) {
      locked(await assign(id));
      locked(await invite(id));
    }
    locked(await ask(owner, "DELETE", `/v1/organizations/roles/${spare.id}`));
    expect((await invite(role.id, await unlocked(owner))).status).toBe(201);
    expect((await assign(role.id, await unlocked(owner))).status).toBe(200);
    expect((await assign("viewer")).status).toBe(200);
    expect((await ask(owner, "DELETE", `/v1/organizations/roles/${spare.id}`)).status).toBe(200);
  });
});

describe("roles that manage access", () => {
  test("creating, editing, assigning and inviting need the unlock, vaults or not", async () => {
    const account = await protect(await signUp("Role owner"));
    const roles = "/v1/organizations/roles";
    const create = (name: string, permissions: string[], token?: string) =>
      ask<{ id: string }>(account, "POST", roles, { name, permissions }, token);
    const edit = (id: string, json: object, token?: string) => ask(account, "PATCH", `${roles}/${id}`, json, token);
    const plain = (await create("Plain", ["memories.write"])).data;
    const guest = await joinTeam(account, "Guest", plain.id);
    const memberPath = `/v1/organizations/members/${await memberIdOf(account, guest)}`;
    for (const permission of ["roles.manage", "members.manage", "apiKeys.manage"]) {
      locked(await create(permission, [permission]));
      locked(await edit(plain.id, { permissions: ["memories.write", permission] }));
      const strong = await create(permission, [permission], await unlocked(account));
      expect(strong.status).toBe(201);
      locked(await edit(strong.data.id, { permissions: [] }));
      locked(await ask(account, "PATCH", memberPath, { role: strong.data.id }));
      locked(await ask(account, "POST", "/v1/organizations/invitations", { role: strong.data.id }));
      expect((await ask(account, "PATCH", memberPath, { role: strong.data.id }, await unlocked(account))).status).toBe(
        200,
      );
      expect((await ask(account, "PATCH", memberPath, { role: plain.id })).status).toBe(200);
      expect((await edit(strong.data.id, { permissions: [] }, await unlocked(account))).status).toBe(200);
    }
    locked(await ask(account, "PATCH", memberPath, { role: "admin" }));
    locked(await ask(account, "POST", "/v1/organizations/invitations", { role: "admin" }));
    expect((await edit(plain.id, { permissions: ["skills.write"] })).status).toBe(200);
  });
});

describe("local commands and agent keys", () => {
  test("creating, importing, editing and enabling a command needs the unlock", async () => {
    const restore = withEnv("RUNELAY_ENABLE_STDIO", true);
    try {
      const config = { kind: "stdio", command: "runelay-command-that-does-not-exist", args: [], env: {} };
      const create = (token?: string) =>
        ask<SourceView>(owner, "POST", "/v1/sources", { name: "gate_cmd", config }, token);
      const change = (json: object, token?: string) => ask(owner, "PATCH", "/v1/sources/gate_cmd", json, token);
      const load = (token?: string) =>
        ask(
          owner,
          "POST",
          "/v1/sources/import",
          {
            sources: [
              { name: "gate_imported", config },
              { name: "gate_second", config },
            ],
          },
          token,
        );
      locked(await create());
      locked(await load());
      const token = await unlocked(owner);
      expect((await create(token)).status).toBe(201);
      expect((await load(await unlocked(owner))).status).toBe(200);
      for (const edit of [{ command: "sh" }, { args: ["-c"] }, { env: { A: "b" } }])
        locked(await change({ config: { ...config, ...edit } }));
      expect((await change({ enabled: false })).status).toBe(200);
      locked(await change({ enabled: true }));
      locked(await change({ enabled: true, name: "gate_renamed" }));
      expect((await change({ enabled: true, config }, await unlocked(owner))).status).toBe(200);
    } finally {
      restore();
    }
  });

  test("a disabled command never starts, whatever asks for it", async () => {
    const restore = withEnv("RUNELAY_ENABLE_STDIO", true);
    const open = spyOn(mcpClient, "connectStdio").mockResolvedValue(ok({ tools: [], close: async () => {} }));
    try {
      const token = await unlocked(owner);
      const config = { kind: "stdio", command: "asleep", args: [], env: {} };
      const path = "/v1/sources/gate_asleep";
      expect((await ask(owner, "POST", "/v1/sources", { name: "gate_asleep", config }, token)).status).toBe(201);
      expect(open).toHaveBeenCalledTimes(1);
      expect((await ask(owner, "PATCH", path, { enabled: false })).status).toBe(200);
      expect((await ask(owner, "POST", `${path}/test`)).status).toBe(404);
      expect((await ask(owner, "PATCH", path, { oauthClient: null })).status).toBe(200);
      expect((await ask(owner, "PATCH", path, { config }, await unlocked(owner))).status).toBe(200);
      expect(
        (await ask(owner, "POST", "/v1/sources", { name: "gate_asleep", config }, await unlocked(owner))).status,
      ).toBe(201);
      expect(open).toHaveBeenCalledTimes(1);
      expect((await ask(owner, "PATCH", path, { enabled: true }, await unlocked(owner))).status).toBe(200);
      expect(open).toHaveBeenCalledTimes(2);
    } finally {
      open.mockRestore();
      restore();
    }
  });

  test("a cookie alone cannot mint a key, directly or through a CLI login", async () => {
    const create = (account: TestAccount, token?: string) =>
      ask<{ key: string }>(account, "POST", "/v1/api-keys", { name: "minted" }, token);
    const begin = async () =>
      (await ask<CliAuthStartView>(owner, "POST", "/v1/cli/auth", { device: "minted-device" })).data;
    const approveLogin = (account: TestAccount, code: string, token?: string) =>
      ask(account, "POST", "/v1/cli/auth/approve", { code }, token);
    const keys = () =>
      db
        .query<{ total: number }, [string]>("SELECT COUNT(*) AS total FROM apikey WHERE referenceId = ?")
        .get(owner.organizationId)?.total ?? 0;
    const before = keys();
    const login = await begin();
    locked(await create(owner));
    locked(await approveLogin(owner, login.code));
    const { token: recovery } = (
      await ask<ProtectionTokenView>(owner, "POST", "/v1/protection/recover", { code: owner.recoveryCodes[0] })
    ).data;
    locked(await create(owner, recovery));
    expect(keys()).toBe(before);
    const token = await unlocked(owner);
    locked(await create(await secondSession(owner), token));
    expect((await create(owner, token)).status).toBe(201);
    locked(await create(owner, token));
    locked(await approveLogin(owner, login.code, token));
    expect((await approveLogin(owner, login.code, await unlocked(owner))).status).toBe(200);
    expect(keys()).toBe(before + 2);
    const open = await signUp("Key maker");
    expect((await create(open)).status).toBe(201);
    expect((await approveLogin(open, (await begin()).code)).status).toBe(200);
    expect((await ask(owner, "POST", "/v1/api-keys/agent", { name: "Cursor" }, token)).error?.code).toBe(
      "API_KEY_REQUIRED",
    );
  });

  test("an agent key that holds grants is not replaced by another key", async () => {
    const caller = (
      await ask<{ key: string }>(owner, "POST", "/v1/api-keys", { name: "computer" }, await unlocked(owner))
    ).data;
    const issue = async (bearer: string) => {
      const response = await call("/v1/api-keys/agent", { method: "POST", bearer, json: { name: "Cursor" } });
      const { data, error } = (await response.json()) as { data: { id: string; key: string }; error: { code: string } };
      return { status: response.status, data, error };
    };
    const first = await issue(caller.key);
    expect(first.status).toBe(201);
    const second = await issue(caller.key);
    expect(second.status).toBe(201);
    const secret = await item({ apiKeyIds: [second.data.id] });
    locked(await issue(caller.key));
    const { data } = await ask<SecretView>(owner, "GET", `/v1/secrets/${secret.id}`);
    expect(data.apiKeyIds).toEqual([second.data.id]);
    expect((await issue(second.data.key)).status).toBe(403);
  });
});
