import { beforeEach, describe, expect, test } from "bun:test";
import type {
  KnowledgeCounts,
  KnowledgeEvent,
  KnowledgeInsights,
  KnowledgeProposalSummary,
  MemoryView,
  Page,
  SkillView,
} from "@runelay/shared";
import { db } from "@/db/connection";
import { setAgentSettings } from "../../../../test/agent-helpers";
import { withQueryFaultAsync } from "../../../../test/db-fault-helpers";
import { resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import {
  addFolder,
  addMemory,
  addSkill,
  agentOf,
  change,
  failure,
  itemOf,
  propose,
  requireReview,
  send,
  submitted,
} from "../../../../test/knowledge-helpers";
import { changeRole, createRole, joinTeam, memberIdOf } from "../../../../test/team-helpers";

let owner: TestAccount;
let author: TestAccount;
let reviewer: TestAccount;

const agentReviewer = async () => {
  const role = await createRole(owner, "Agent reviewer", [
    "knowledge.review",
    "memories.write",
    "skills.write",
    "approvals.agent",
  ]);
  return joinTeam(owner, "Agent reviewer", role.data.id);
};

const listed = async (account: TestAccount, search = "") =>
  (await send<Page<KnowledgeProposalSummary>>(account, "GET", `/knowledge/proposals${search}`)).data;

beforeEach(async () => {
  resetDatabase();
  owner = await signUp("Proposal Owner");
  author = await joinTeam(owner, "Author");
  reviewer = await joinTeam(owner, "Reviewer", "admin");
  await addMemory(owner, "team-note");
});

describe("the path of a proposal", () => {
  test("a draft stays with its author, waits for a review and then publishes even with the review on", async () => {
    await requireReview(owner, true);
    const draft = await propose(author, "new-rule");
    expect(draft).toMatchObject({
      status: 201,
      data: { state: "draft", canEdit: true, canReview: false, before: null },
    });
    expect((await listed(reviewer)).total).toBe(0);
    expect(await send(reviewer, "GET", `/knowledge/proposals/${draft.data.id}`)).toMatchObject(
      failure(404, "NOT_FOUND"),
    );
    const pending = await change(author, draft.data, "submit");
    expect(pending.data).toMatchObject({ state: "pending", canEdit: true });
    expect((await listed(reviewer)).items[0]).toMatchObject({ slug: "new-rule", canReview: true, canEdit: false });
    expect((await listed(reviewer)).items[0]).not.toHaveProperty("body");
    expect((await change(reviewer, pending.data, "approve")).data).toMatchObject({
      state: "approved",
      reviewerId: reviewer.userId,
      reviewerOrigin: "human",
    });
    expect((await send<MemoryView>(author, "GET", "/memories/new-rule")).data).toMatchObject({
      name: "Title of new-rule",
      body: "Proposed text of new-rule",
      visibility: "shared",
    });
  });

  test("changes an existing memory, creates a skill and changes it", async () => {
    const edit = await submitted(author, "team-note", { baseRevision: 1 });
    expect(edit.before).toMatchObject({ body: "notes about team-note", revision: 1, redacted: false });
    expect((await change(reviewer, edit, "approve")).data.state).toBe("approved");
    expect((await send<MemoryView>(author, "GET", "/memories/team-note")).data.body).toBe("Proposed text of team-note");
    const skill = await submitted(author, "team-skill", { kind: "skill" });
    expect((await change(reviewer, skill, "approve")).data.state).toBe("approved");
    const { revision } = await itemOf(author, "team-skill", "skill");
    const next = await submitted(author, "team-skill", { kind: "skill", body: "Newer steps", baseRevision: revision });
    expect((await change(reviewer, next, "approve")).data.state).toBe("approved");
    expect((await send<SkillView>(author, "GET", "/skills/team-skill")).data).toMatchObject({
      body: "Newer steps",
      enabled: true,
      visibility: "shared",
    });
  });

  test("editing goes back to a draft, repeating a draft reuses it and withdrawing closes it", async () => {
    const pending = await submitted(author, "new-rule");
    expect((await propose(author, "new-rule")).data.id).toBe(pending.id);
    const edited = await change(author, pending, "edit", { title: "Clearer", body: "Better", reason: "Typo" });
    expect(edited.data).toMatchObject({ state: "draft", title: "Clearer", body: "Better", reason: "Typo" });
    expect((await listed(reviewer)).total).toBe(0);
    const withdrawn = await change(author, edited.data, "withdraw");
    expect(withdrawn.data).toMatchObject({ state: "withdrawn", canEdit: false });
    expect(await change(author, withdrawn.data, "submit")).toMatchObject(failure(409, "VERSION_CONFLICT"));
  });

  test("rejecting keeps the published text", async () => {
    const edit = await submitted(author, "team-note", { baseRevision: 1 });
    expect((await change(reviewer, edit, "reject")).data).toMatchObject({ state: "rejected" });
    expect((await itemOf(owner, "team-note")).revision).toBe(1);
  });

  test("search, state, kind and pages run on the server, pending first", async () => {
    const first = await submitted(author, "alpha-rule");
    await propose(author, "beta-rule");
    await propose(author, "gamma-steps", { kind: "skill" });
    expect((await listed(author)).items[0]?.id).toBe(first.id);
    expect(await listed(author, "?limit=2")).toMatchObject({ total: 3, nextCursor: 2 });
    expect((await listed(author, "?q=BETA")).items.map(({ slug }) => slug)).toEqual(["beta-rule"]);
    expect((await listed(author, "?kind=skill")).total).toBe(1);
    expect((await listed(author, "?state=pending")).total).toBe(1);
  });
});

describe("who decides", () => {
  test("nobody decides their own proposal, not even the owner or through an agent", async () => {
    const proposal = await submitted(owner, "own-rule");
    const agent = await agentOf(owner);
    await setAgentSettings(owner, { agentGovernance: true, agentItemsVisibility: "shared" });
    for (const caller of [owner, agent]) {
      for (const action of ["approve", "reject"]) {
        expect(await change(caller, proposal, action)).toMatchObject(failure(403, "FORBIDDEN"));
      }
    }
    const written = await submitted(agent, "agent-rule");
    expect(written.origin).toBe("agent");
    expect(await change(owner, written, "approve")).toMatchObject(failure(403, "FORBIDDEN"));
    expect((await send(owner, "GET", "/memories/own-rule")).status).toBe(404);
    expect((await send(owner, "GET", "/memories/agent-rule")).status).toBe(404);
  });

  test("it takes knowledge.review and the right to write that kind", async () => {
    const proposal = await submitted(owner, "new-rule");
    expect(await change(author, proposal, "approve")).toMatchObject(failure(404, "NOT_FOUND"));
    const role = await createRole(owner, "Skill reviewer", ["knowledge.review", "skills.write"]);
    const partial = await joinTeam(owner, "Partial", role.data.id);
    expect((await listed(partial)).total).toBe(0);
    expect(await change(partial, proposal, "approve")).toMatchObject(failure(404, "NOT_FOUND"));
    const skill = await submitted(owner, "new-steps", { kind: "skill" });
    expect((await change(partial, skill, "approve")).data.state).toBe("approved");
  });

  test("an agent decides only with the governance on and a role that approves by agent", async () => {
    const proposal = await submitted(author, "new-rule");
    const allowed = await agentReviewer();
    const agent = await agentOf(allowed);
    expect(await change(agent, proposal, "approve")).toMatchObject(failure(403, "AGENT_GOVERNANCE_DISABLED"));
    await setAgentSettings(owner, { agentGovernance: true });
    await setAgentSettings(allowed, { agentItemsVisibility: "shared" });
    expect(await change(await agentOf(reviewer), proposal, "approve")).toMatchObject(failure(403, "FORBIDDEN"));
    const role = await createRole(owner, "Panel reviewer", ["knowledge.review", "memories.write", "skills.write"]);
    const panelOnly = await joinTeam(owner, "Panel only", role.data.id);
    expect(await change(await agentOf(panelOnly), proposal, "approve")).toMatchObject(failure(403, "FORBIDDEN"));
    expect(await change(await agentOf(panelOnly), proposal, "reject")).toMatchObject(failure(403, "FORBIDDEN"));
    expect((await change(agent, proposal, "approve")).data).toMatchObject({
      state: "approved",
      reviewerOrigin: "agent",
    });
  });

  test("an agent that cannot share cannot submit nor publish something new", async () => {
    const agent = await agentOf(author);
    const draft = await propose(agent, "agent-rule");
    expect(await change(agent, draft.data, "submit")).toMatchObject(failure(403, "AGENT_SHARING_DISABLED"));
    const proposal = await submitted(author, "new-rule");
    await setAgentSettings(owner, { agentGovernance: true });
    expect(await change(await agentOf(await agentReviewer()), proposal, "approve")).toMatchObject(
      failure(403, "AGENT_SHARING_DISABLED"),
    );
  });

  test("only the author edits, and an agent does not touch what a person wrote", async () => {
    const proposal = await submitted(author, "new-rule");
    expect(await change(reviewer, proposal, "edit", { body: "Mine" })).toMatchObject(failure(403, "FORBIDDEN"));
    const agent = await agentOf(author);
    expect(
      (await send<Page<KnowledgeProposalSummary>>(agent, "GET", "/knowledge/proposals")).data.items[0],
    ).toMatchObject({
      canEdit: false,
    });
    expect(await change(agent, proposal, "withdraw")).toMatchObject(failure(403, "FORBIDDEN"));
    const draft = await propose(agent, "agent-rule");
    expect((await change(author, draft.data, "edit", { body: "Reviewed by me" })).data.body).toBe("Reviewed by me");
  });

  test("a role without writing can neither propose nor keep a proposal alive", async () => {
    const proposal = await submitted(author, "new-rule");
    const role = await createRole(owner, "Reader", []);
    await changeRole(owner, await memberIdOf(owner, author), role.data.id);
    expect(await propose(author, "other-rule")).toMatchObject(failure(403, "FORBIDDEN"));
    expect(await change(author, proposal, "withdraw")).toMatchObject(failure(403, "FORBIDDEN"));
    expect(await change(reviewer, proposal, "approve")).toMatchObject(failure(403, "FORBIDDEN"));
    expect((await send(owner, "GET", "/memories/new-rule")).status).toBe(404);
    expect((await change(reviewer, proposal, "reject")).data.state).toBe("rejected");
  });

  test("an author who lost the folder cannot publish in it", async () => {
    const folderId = await addFolder(owner, "Closed");
    const proposal = await submitted(author, "folder-rule", { folderId });
    expect(proposal.folder).toBe("Closed");
    const role = await createRole(owner, "Inside", ["memories.write"]);
    await send(owner, "PATCH", `/memory-folders/${folderId}/access`, { roleIds: [role.data.id] });
    expect(await change(owner, proposal, "approve")).toMatchObject(failure(403, "FORBIDDEN"));
  });

  test("a person who leaves takes the open proposals away", async () => {
    await submitted(author, "new-rule");
    await send(owner, "DELETE", `/organizations/members/${await memberIdOf(owner, author)}`);
    expect((await listed(reviewer)).total).toBe(0);
  });
});

describe("what can be proposed", () => {
  test("refuses a private or pinned item, an old revision, a taken address and another folder", async () => {
    await addMemory(author, "own-note", { visibility: "private" });
    await addMemory(owner, "pinned-note", { pinned: true });
    const folderId = await addFolder(owner, "Team");
    expect(await propose(author, "own-note", { baseRevision: 1 })).toMatchObject(failure(403, "FORBIDDEN"));
    expect(await propose(author, "pinned-note", { baseRevision: 1 })).toMatchObject(failure(403, "FORBIDDEN"));
    expect(await propose(author, "team-note", { baseRevision: 9 })).toMatchObject(failure(409, "VERSION_CONFLICT"));
    expect(await propose(author, "team-note")).toMatchObject(failure(409, "VERSION_CONFLICT"));
    expect(await propose(author, "absent-note", { baseRevision: 1 })).toMatchObject(failure(404, "NOT_FOUND"));
    expect(await propose(author, "team-note", { baseRevision: 1, folderId })).toMatchObject(
      failure(400, "INVALID_INPUT"),
    );
    await addSkill(owner, "loose-steps");
    expect(await propose(author, "loose-steps", { kind: "skill", baseRevision: 1, folderId })).toMatchObject(
      failure(400, "INVALID_INPUT"),
    );
    const filed = await submitted(author, "steps", { kind: "skill", folderId });
    expect(filed.folderId).toBe(folderId);
    expect((await change(owner, filed, "approve")).data.state).toBe("approved");
    expect((await send<{ folderId: string }>(owner, "GET", "/skills/steps")).data.folderId).toBe(folderId);
  });

  test("refuses credentials, e-mails and hidden characters in any field", async () => {
    for (const text of ["password: hunter2", "ghp_abcdefghijklmnop", "write to person@example.com", "safe\u202Etext"]) {
      for (const field of ["title", "body", "reason"]) {
        expect(await propose(author, "unsafe", { [field]: text })).toMatchObject(failure(400, "INVALID_INPUT"));
      }
    }
    const draft = await propose(author, "new-rule");
    expect(await change(author, draft.data, "edit", { body: "token=abc123" })).toMatchObject(
      failure(400, "INVALID_INPUT"),
    );
    expect(await change(author, draft.data, "submit", { body: "Sneaked in" })).toMatchObject(
      failure(400, "INVALID_INPUT"),
    );
  });

  test("published text with a credential is hidden and blocks the approval", async () => {
    await addMemory(owner, "leaky-note", { body: "the password: hunter2" });
    const proposal = await submitted(author, "leaky-note", { baseRevision: 1 });
    expect(proposal.before).toEqual({ name: "leaky-note", body: "", revision: 1, redacted: true });
    expect(await change(reviewer, proposal, "approve")).toMatchObject(failure(403, "FORBIDDEN"));
    expect((await send<MemoryView>(owner, "GET", "/memories/leaky-note")).data.body).toBe("the password: hunter2");
  });

  test("a change underneath makes the proposal stale until it is rebased", async () => {
    const proposal = await submitted(author, "team-note", { baseRevision: 1 });
    await send(owner, "PATCH", "/memories/team-note", { body: "changed meanwhile" });
    expect((await listed(reviewer)).items[0]).toMatchObject({ stale: true });
    expect(await change(reviewer, proposal, "approve")).toMatchObject(failure(409, "VERSION_CONFLICT"));
    expect(await change(author, proposal, "edit", { baseRevision: 7 })).toMatchObject(failure(409, "VERSION_CONFLICT"));
    const rebased = await change(author, proposal, "edit", { baseRevision: 2 });
    const pending = await change(author, rebased.data, "submit");
    expect(pending.data).toMatchObject({ stale: false, baseRevision: 2 });
    expect((await change(reviewer, pending.data, "approve")).data.state).toBe("approved");
  });

  test("a taken address, a pin and an outdated screen stop the approval", async () => {
    const taken = await submitted(author, "taken-rule");
    await addMemory(owner, "taken-rule");
    expect(await change(reviewer, taken, "approve")).toMatchObject(failure(409, "VERSION_CONFLICT"));
    const pinned = await submitted(author, "team-note", { baseRevision: 1 });
    expect(await change(reviewer, { ...pinned, updatedAt: "2026-01-01T00:00:00.000Z" }, "approve")).toMatchObject(
      failure(409, "VERSION_CONFLICT"),
    );
    await send(owner, "PATCH", "/memories/team-note", { pinned: true });
    expect(await change(reviewer, pinned, "approve")).toMatchObject(failure(409, "VERSION_CONFLICT"));
    const draft = await propose(author, "still-draft");
    await submitted(author, "sent-rule");
    expect(await change(reviewer, draft.data, "approve")).toMatchObject(failure(404, "NOT_FOUND"));
  });

  test("making the item private or deleting it removes its proposals", async () => {
    await submitted(author, "team-note", { baseRevision: 1 });
    await addSkill(owner, "team-skill");
    await submitted(author, "team-skill", { kind: "skill", baseRevision: 1 });
    await send(owner, "PATCH", "/memories/team-note", { visibility: "private" });
    await send(owner, "DELETE", "/skills/team-skill");
    expect(db.query("SELECT COUNT(*) AS total FROM knowledge_proposals").get()).toEqual({ total: 0 });
  });
});

describe("numbers and failures", () => {
  test("counts what waits for the person and what nobody can decide", async () => {
    await submitted(author, "new-rule");
    const counts = async (account: TestAccount) =>
      (await send<KnowledgeCounts>(account, "GET", "/knowledge/counts")).data.pendingProposals;
    expect(await counts(reviewer)).toBe(1);
    const insights = async () => (await send<KnowledgeInsights>(owner, "GET", "/knowledge/insights")).data;
    expect(await insights()).toMatchObject({ pending: 1, unreviewed: 0 });
    await changeRole(owner, await memberIdOf(owner, reviewer), "member");
    await submitted(owner, "owner-rule");
    expect(await insights()).toMatchObject({ pending: 2, unreviewed: 1 });
  });

  test("a denied decision is recorded without telling who reads the history", async () => {
    const proposal = await submitted(owner, "own-rule");
    await change(owner, proposal, "approve");
    await change(owner, { ...proposal, id: "not-an-id" }, "approve");
    expect(db.query("SELECT subject FROM knowledge_events WHERE outcome = 'denied' ORDER BY id").all()).toEqual([
      { subject: proposal.id },
    ]);
    const history = await send<Page<KnowledgeEvent>>(owner, "GET", "/knowledge/timeline?event=review");
    expect(history.data.total).toBe(0);
  });

  test("a storage failure publishes nothing and never hides the refusal", async () => {
    const proposal = await submitted(author, "new-rule");
    const failed = await withQueryFaultAsync(
      (sql) => sql.startsWith("UPDATE knowledge_proposals"),
      () => change(reviewer, proposal, "approve"),
    );
    expect(failed).toMatchObject(failure(500, "STORAGE_FAILED"));
    expect((await send(owner, "GET", "/memories/new-rule")).status).toBe(404);
    const own = await submitted(owner, "own-rule");
    const denied = await withQueryFaultAsync(
      (sql) => sql.startsWith("INSERT INTO knowledge_events"),
      () => change(owner, own, "approve"),
    );
    expect(denied).toMatchObject(failure(403, "FORBIDDEN"));
  });
});
