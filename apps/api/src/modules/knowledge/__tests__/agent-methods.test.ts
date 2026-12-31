import { beforeEach, expect, test } from "bun:test";
import type {
  AssistResponse,
  KnowledgeCapabilities,
  KnowledgeInsights,
  KnowledgeProposal,
  KnowledgeProposalSummary,
  Page,
} from "@runelay/shared";
import { executeDescriptions } from "@/modules/gateway/services/codemode.service";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import { runAgent, setAgentSettings } from "../../../../test/agent-helpers";
import { createApiKey, resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import { addMemory, detailOf, itemOf } from "../../../../test/knowledge-helpers";
import { joinTeam } from "../../../../test/team-helpers";

const EXECUTE_DESCRIPTION_MAX = 5_500;

let owner: TestAccount;
let member: TestAccount;
let ownerAgent: GatewayCaller;
let memberAgent: GatewayCaller;

const callerOf = async (account: TestAccount): Promise<GatewayCaller> => ({
  organizationId: owner.organizationId,
  apiKeyId: (await createApiKey(account, "agent")).id,
  viewerId: account.userId,
});

const call = <T>(caller: GatewayCaller, method: string, args: Record<string, unknown> = {}, allowWrites = true) =>
  runAgent<T>(caller, `runelay.${method}(${JSON.stringify(args)})`, allowWrites);

const draft = { kind: "memory", slug: "new-rule", title: "New rule", body: "Rule text", reason: "Asked by the team" };

beforeEach(async () => {
  resetDatabase();
  owner = await signUp("Agent Owner");
  member = await joinTeam(owner, "Member");
  ownerAgent = await callerOf(owner);
  memberAgent = await callerOf(member);
  await addMemory(owner, "opening-hours", { body: "opening hours from nine" });
});

test("reads the guidance, the rules of the team and the numbers without the write permission", async () => {
  const answer = await call<AssistResponse>(memberAgent, "assist", { intent: "opening hours" }, false);
  expect(answer.data).toMatchObject({ status: "matched", items: [{ slug: "opening-hours", revision: 1 }] });
  expect((await call<KnowledgeCapabilities>(ownerAgent, "knowledge_capabilities", {}, false)).data).toEqual({
    requireReview: false,
    canReview: false,
    canManage: false,
  });
  expect((await call<KnowledgeInsights>(ownerAgent, "knowledge_insights", { days: 30 }, false)).data).toMatchObject({
    days: 30,
    created: 1,
    pending: 0,
    singleOwnerSkills: null,
  });
});

test("proposes, submits and decides only inside execute_write", async () => {
  const refused = { data: null, error: { code: "FORBIDDEN" } };
  expect(await call(memberAgent, "propose_change", draft, false)).toMatchObject(refused);
  await setAgentSettings(member, { agentItemsVisibility: "shared" });
  const proposal = (await call<KnowledgeProposal>(memberAgent, "propose_change", draft)).data;
  expect(proposal).toMatchObject({ state: "draft", origin: "agent" });
  const submit = { id: proposal.id, action: "submit", updatedAt: proposal.updatedAt };
  expect(await call(memberAgent, "change_proposal", submit, false)).toMatchObject(refused);
  const pending = (await call<KnowledgeProposal>(memberAgent, "change_proposal", submit)).data;
  expect(pending.state).toBe("pending");
  const approve = { id: pending.id, action: "approve", updatedAt: pending.updatedAt };
  expect(await call(ownerAgent, "change_proposal", approve)).toMatchObject({
    error: { code: "AGENT_GOVERNANCE_DISABLED" },
  });
  expect((await call<Page<KnowledgeProposalSummary>>(ownerAgent, "list_proposals", {}, false)).data.total).toBe(0);
  await setAgentSettings(owner, { agentGovernance: true, agentItemsVisibility: "shared" });
  expect((await call<KnowledgeProposal>(ownerAgent, "read_proposal", { id: pending.id }, false)).data).toMatchObject({
    body: "Rule text",
    canReview: true,
  });
  expect((await call<KnowledgeProposal>(ownerAgent, "change_proposal", approve)).data).toMatchObject({
    state: "approved",
    reviewerOrigin: "agent",
  });
  expect((await itemOf(member, "new-rule")).revision).toBe(1);
});

test("a memory written by an agent carries that in its history", async () => {
  await setAgentSettings(owner, { agentItemsVisibility: "shared" });
  await call(ownerAgent, "write_memory", { slug: "agent-note", name: "Agent note", body: "written by the agent" });
  expect(await detailOf(member, "memory", "agent-note")).toMatchObject({
    editorName: "Agent Owner",
    editedByAgent: true,
  });
});

test("the new methods only add their names to the description of execute", () => {
  const { execute, executeWrite } = executeDescriptions(ownerAgent);
  expect(execute).toContain("propose_change");
  expect(execute).not.toContain("KnowledgeProposal");
  expect(execute.length).toBeLessThan(EXECUTE_DESCRIPTION_MAX);
  expect(executeWrite.length).toBeLessThan(EXECUTE_DESCRIPTION_MAX / 4);
});
