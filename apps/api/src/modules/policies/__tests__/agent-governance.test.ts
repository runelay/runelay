import { beforeAll, expect, test } from "bun:test";
import { ok, type PolicyView } from "@runelay/shared";
import { db } from "@/db/connection";
import { callTrackedTool } from "@/modules/gateway/services/tool-call.service";
import { APPROVAL_OWN_REQUEST_MESSAGE } from "@/modules/policies/constants/policy.constants";
import { runAgent, setAgentSettings } from "../../../../test/agent-helpers";
import { body, call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { joinTeam } from "../../../../test/team-helpers";

let owner: TestAccount;
let member: TestAccount;
let ownerKey: string;
let policyId: string;

const rule = { name: "Pay", source: "bank", tool: "pay", action: "approve" };
const send = async <T>(auth: { cookie?: string; bearer?: string }, method: string, path: string, json?: unknown) => {
  const response = await call(`/v1${path}`, { method, ...auth, json });
  return { status: response.status, ...(await body<T>(response)) };
};
const agent = (code: string) =>
  runAgent({ organizationId: owner.organizationId, apiKeyId: null, viewerId: owner.userId }, code);

const requestAs = async (account: TestAccount, amount: number) => {
  const result = await callTrackedTool(
    { organizationId: owner.organizationId, apiKeyId: null, viewerId: account.userId },
    { name: "pay", source: "bank", description: "", inputSchema: { type: "object" }, call: async () => ok(null) },
    { amount },
  );
  return (result.error?.details as { approvalId: string } | undefined)?.approvalId ?? "";
};
const statusOf = (id: string) =>
  db.query<{ status: string }, [string]>("SELECT status FROM tool_approvals WHERE id = ?").get(id)?.status;

beforeAll(async () => {
  owner = await signUp("Governance Owner");
  member = await joinTeam(owner, "Governance Member");
  ownerKey = (await createApiKey(owner, "agent")).key;
  policyId = (await send<PolicyView>({ cookie: owner.cookie }, "POST", "/policies", rule)).data.id;
});

test("by default a key changes no policy and decides nothing, the owner's included, and reads go on", async () => {
  const pending = await requestAs(member, 1);
  const auth = { bearer: ownerKey };
  const refusals = [
    await send(auth, "POST", "/policies", rule),
    await send(auth, "PATCH", `/policies/${policyId}`, { enabled: false }),
    await send(auth, "DELETE", `/policies/${policyId}`),
    await send(auth, "POST", `/approvals/${pending}/approve`, {}),
    await send(auth, "POST", `/approvals/${pending}/deny`, {}),
  ];
  expect(refusals.map(({ status }) => status)).toEqual(Array(5).fill(403));
  const viaMcp = [
    await agent(`runelay.create_policy(${JSON.stringify(rule)})`),
    await agent(`runelay.update_policy({ id: "${policyId}", enabled: false })`),
    await agent(`runelay.delete_policy({ id: "${policyId}" })`),
  ];
  expect([...refusals, ...viaMcp].map(({ error }) => error?.code)).toEqual(Array(8).fill("AGENT_GOVERNANCE_DISABLED"));
  expect(refusals[0]?.error?.message).toContain("Configurações > Políticas");
  expect(statusOf(pending)).toBe("pending");
  for (const path of ["/policies", "/approvals", `/approvals/${pending}`])
    expect((await send(auth, "GET", path)).status).toBe(200);
  expect((await agent("runelay.list_policies()")).error).toBeNull();
  expect((await send({ cookie: owner.cookie }, "POST", `/approvals/${pending}/approve`, {})).status).toBe(200);
});

test("a key never decides a request of its own user, even with the switch on", async () => {
  await setAgentSettings(owner, { agentGovernance: true });
  const own = await requestAs(owner, 2);
  const theirs = await requestAs(member, 3);
  const second = (await createApiKey(owner, "another agent")).key;
  for (const bearer of [ownerKey, second])
    for (const verdict of ["approve", "deny"]) {
      const refused = await send({ bearer }, "POST", `/approvals/${own}/${verdict}`, {});
      expect(refused.status).toBe(403);
      expect(refused.error?.message).toBe(APPROVAL_OWN_REQUEST_MESSAGE);
    }
  expect(statusOf(own)).toBe("pending");
  expect((await send({ bearer: ownerKey }, "POST", `/approvals/${theirs}/approve`, {})).status).toBe(200);
  expect((await send({ cookie: owner.cookie }, "POST", `/approvals/${own}/approve`, {})).status).toBe(200);
});

test("one organization's switch does not open another", async () => {
  const other = await signUp("Governance Other");
  const otherKey = (await createApiKey(other, "agent")).key;
  await setAgentSettings(owner, { agentGovernance: true });
  expect((await send({ bearer: ownerKey }, "POST", "/policies", rule)).status).toBe(201);
  expect((await send({ bearer: otherKey }, "POST", "/policies", rule)).error?.code).toBe("AGENT_GOVERNANCE_DISABLED");
});
