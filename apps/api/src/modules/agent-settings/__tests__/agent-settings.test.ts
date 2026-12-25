import { beforeEach, describe, expect, test } from "bun:test";
import type { AgentSettingsView } from "@runelay/shared";
import { db } from "@/db/connection";
import { body, call, createApiKey, resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import { ask, protect, unlocked } from "../../../../test/protection-helpers";
import { joinTeam, memberIdOf } from "../../../../test/team-helpers";

const PATH = "/v1/settings/agents";
const read = async (account: TestAccount) => (await ask<AgentSettingsView>(account, "GET", PATH)).data;
const patch = (account: TestAccount, json: unknown, token?: string) =>
  ask<AgentSettingsView>(account, "PATCH", PATH, json, token);

beforeEach(resetDatabase);

describe("agent settings", () => {
  test("start on the safe values for a new and an existing member and organization", async () => {
    const owner = await signUp();
    const member = await joinTeam(owner, "Bia", "member");
    expect(await read(owner)).toEqual({
      agentItemsVisibility: "private",
      agentGovernance: false,
      canManageGovernance: true,
    });
    expect(await read(member)).toEqual({
      agentItemsVisibility: "private",
      agentGovernance: false,
      canManageGovernance: false,
    });
  });

  test("a key gets 403 on both routes, also the owner's", async () => {
    const owner = await signUp();
    const { key } = await createApiKey(owner, "agente");
    for (const request of [
      await call(PATH, { bearer: key }),
      await call(PATH, { method: "PATCH", bearer: key, json: { agentItemsVisibility: "shared" } }),
    ]) {
      expect(request.status).toBe(403);
      expect((await body(request)).error?.code).toBe("FORBIDDEN");
    }
    expect((await read(owner)).agentItemsVisibility).toBe("private");
  });

  test("one member's choice does not change another's", async () => {
    const owner = await signUp();
    const member = await joinTeam(owner, "Bia", "member");
    expect((await patch(member, { agentItemsVisibility: "shared" })).data.agentItemsVisibility).toBe("shared");
    expect((await read(owner)).agentItemsVisibility).toBe("private");
  });

  test("the governance switch needs policies.manage and stays in its organization", async () => {
    const owner = await signUp();
    const member = await joinTeam(owner, "Bia", "member");
    const other = await signUp("outra@example.com");
    expect((await patch(member, { agentGovernance: true })).status).toBe(403);
    expect((await patch(member, { agentItemsVisibility: "shared", agentGovernance: true })).status).toBe(403);
    expect((await read(member)).agentItemsVisibility).toBe("private");
    expect((await patch(owner, { agentGovernance: true })).data.agentGovernance).toBe(true);
    expect((await read(member)).agentGovernance).toBe(true);
    expect((await read(other)).agentGovernance).toBe(false);
  });

  test("an empty or unknown body is refused", async () => {
    const owner = await signUp();
    expect((await patch(owner, {})).status).toBe(400);
    expect((await patch(owner, { agentItemsVisibility: "todos" })).status).toBe(400);
    expect((await patch(owner, { outro: true })).status).toBe(400);
  });

  test("only the looser values ask a protected account to unlock", async () => {
    const owner = await protect(await signUp());
    for (const loose of [{ agentItemsVisibility: "shared" }, { agentGovernance: true }])
      expect((await patch(owner, loose)).error?.code).toBe("UNLOCK_REQUIRED");
    const token = await unlocked(owner);
    expect((await patch(owner, { agentItemsVisibility: "shared", agentGovernance: true }, token)).status).toBe(200);
    const safe = await patch(owner, { agentItemsVisibility: "private", agentGovernance: false });
    expect(safe.data).toMatchObject({ agentItemsVisibility: "private", agentGovernance: false });
  });

  test("a change is recorded, and a member who leaves takes the choice along", async () => {
    const owner = await signUp();
    const member = await joinTeam(owner, "Bia", "member");
    await patch(member, { agentItemsVisibility: "shared" });
    const { count } = db
      .query<{ count: number }, []>("SELECT count(*) AS count FROM audit_events WHERE path = '/v1/settings/agents'")
      .get() ?? { count: 0 };
    expect(count).toBe(1);
    const removed = await ask(owner, "DELETE", `/v1/organizations/members/${await memberIdOf(owner, member)}`);
    expect(removed.status).toBe(200);
    expect(db.query("SELECT 1 FROM member_agent_settings").all()).toEqual([]);
  });
});
