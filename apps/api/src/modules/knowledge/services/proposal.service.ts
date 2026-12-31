import {
  type ChangeProposalInput,
  type CreateProposalInput,
  type ErrorCode,
  fail,
  isSafeText,
  knowledgeIdSchema,
  type KnowledgeKind,
  type KnowledgeProposal,
  type KnowledgeProposalSummary,
  type ListProposalsInput,
  ok,
  type Page,
  type Result,
  type TeamPermission,
} from "@runelay/shared";
import { transact } from "@/db/transact";
import { findAgentGovernance } from "@/modules/agent-settings/repositories/agent-settings.repository";
import { newItemVisibility } from "@/modules/agent-settings/services/agent-visibility.service";
import {
  AUTHOR_LOST_ACCESS_MESSAGE,
  OWN_PROPOSAL_MESSAGE,
  PROPOSAL_FOLDER_MESSAGE,
  PROPOSAL_TARGET_MESSAGE,
  REDACTED_CONTENT_MESSAGE,
  WRITTEN_BY_PERSON_MESSAGE,
} from "@/modules/knowledge/constants/knowledge.constants";
import { recordEvent } from "@/modules/knowledge/repositories/event.repository";
import { findItem } from "@/modules/knowledge/repositories/item.repository";
import {
  findProposal,
  findSameDraft,
  insertDraft,
  pageProposals,
  updateProposal,
} from "@/modules/knowledge/repositories/proposal.repository";
import { type KnowledgeRights, rightsOf } from "@/modules/knowledge/services/access.service";
import { Reviewed } from "@/modules/knowledge/services/publication-guard.service";
import type { KnowledgeCaller, ProposalRow, StoredItem } from "@/modules/knowledge/types/knowledge.types";
import { missing, reading } from "@/modules/knowledge/utils/result";
import { createMemory, updateMemory } from "@/modules/memories/services/memory.service";
import { ensureMemoryFolder } from "@/modules/memory-folders/services/memory-folder.service";
import { ensurePermission } from "@/modules/organizations/services/permission.service";
import { APPROVAL_AGENT_FORBIDDEN_MESSAGE } from "@/modules/policies/constants/policy.constants";
import { createSkill, updateSkill } from "@/modules/skills/services/skill.service";

const DENIED_CODES: ErrorCode[] = ["FORBIDDEN", "AGENT_GOVERNANCE_DISABLED", "AGENT_SHARING_DISABLED"];

const writePermission = (kind: KnowledgeKind): TeamPermission => (kind === "skill" ? "skills.write" : "memories.write");

const isStale = (row: ProposalRow) =>
  row.pinned === 1 || row.collision === 1 || row.currentRevision !== row.baseRevision;

const isReachable = (row: ProposalRow, { human }: KnowledgeRights) => human || row.origin === "agent";

const safeOr = (text: string | null) => (text !== null && isSafeText(text) ? text : "");

const summaryOf = (row: ProposalRow, rights: KnowledgeRights): KnowledgeProposalSummary => {
  const open = row.state === "draft" || row.state === "pending";
  const { currentName, currentBody, currentRevision } = row;
  return {
    id: row.id,
    kind: row.kind,
    slug: row.slug,
    title: row.title,
    reason: row.reason,
    folderId: row.folderId,
    folder: row.folder,
    state: row.state,
    baseRevision: row.baseRevision,
    origin: row.origin,
    authorId: row.authorId,
    reviewerId: row.reviewerId,
    reviewerOrigin: row.reviewerOrigin,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    before:
      currentRevision === null
        ? null
        : {
            name: safeOr(currentName),
            revision: currentRevision,
            redacted: ![currentName, currentBody].every((text) => text !== null && isSafeText(text)),
          },
    canEdit: row.author === 1 && open && isReachable(row, rights),
    canReview: row.review === 1 && row.author === 0 && row.state === "pending",
    stale: open && isStale(row),
  };
};

const viewOf = (row: ProposalRow, rights: KnowledgeRights): KnowledgeProposal => {
  const summary = summaryOf(row, rights);
  return {
    ...summary,
    body: row.body,
    before: summary.before && { ...summary.before, body: safeOr(row.currentBody) },
  };
};

const readView = (caller: KnowledgeCaller, rights: KnowledgeRights, id: string): Result<KnowledgeProposal> => {
  const row = findProposal(caller, rights, id);
  return row ? ok(viewOf(row, rights)) : missing();
};

export const listProposals = (
  caller: KnowledgeCaller,
  input: ListProposalsInput,
): Result<Page<KnowledgeProposalSummary>> =>
  reading(() => {
    const rights = rightsOf(caller);
    if (rights.error) return rights;
    const page = pageProposals(caller, rights.data, input);
    return ok({ ...page, items: page.items.map((row) => summaryOf(row, rights.data)) });
  });

export const readProposal = (caller: KnowledgeCaller, id: string): Result<KnowledgeProposal> =>
  reading(() => {
    const rights = rightsOf(caller);
    return rights.error ? rights : readView(caller, rights.data, id);
  });

const targetOf = (caller: KnowledgeCaller, input: CreateProposalInput): Result<StoredItem | null> => {
  const found = findItem(caller, input.kind, input.slug);
  if (!input.baseRevision) {
    if (!found.error) return fail("VERSION_CONFLICT");
    return found.error.code === "NOT_FOUND" ? ok(null) : found;
  }
  if (found.error) return found;
  if (found.data.ownerUserId || found.data.pinned) return fail("FORBIDDEN", PROPOSAL_TARGET_MESSAGE);
  if (found.data.revision !== input.baseRevision) return fail("VERSION_CONFLICT");
  if (input.folderId && input.folderId !== found.data.folderId) return fail("INVALID_INPUT", PROPOSAL_FOLDER_MESSAGE);
  return found;
};

export const createProposal = (caller: KnowledgeCaller, input: CreateProposalInput): Result<KnowledgeProposal> =>
  transact(() => {
    const rights = rightsOf(caller);
    if (rights.error) return rights;
    const allowed = ensurePermission(caller.organizationId, caller.viewerId, writePermission(input.kind));
    if (allowed.error) return allowed;
    if (input.kind === "skill" && input.folderId) return fail("INVALID_INPUT", PROPOSAL_FOLDER_MESSAGE);
    const target = targetOf(caller, input);
    if (target.error) return target;
    const draft = target.data ? { ...input, folderId: target.data.folderId } : input;
    const folder = ensureMemoryFolder(caller.organizationId, draft.folderId, caller.viewerId);
    if (folder.error) return folder;
    const id = findSameDraft(caller, draft, target.data) ?? insertDraft(caller, draft, target.data);
    return readView(caller, rights.data, id);
  });

const authorStillWrites = (organizationId: string, { authorId, folderId, kind }: ProposalRow): Result<null> => {
  const folder = ensureMemoryFolder(organizationId, folderId, authorId);
  const allowed = folder.error ? folder : ensurePermission(organizationId, authorId, writePermission(kind));
  if (!allowed.error) return ok(null);
  return ["FORBIDDEN", "MEMORY_FOLDER_NOT_FOUND"].includes(allowed.error.code)
    ? fail("FORBIDDEN", AUTHOR_LOST_ACCESS_MESSAGE)
    : { data: null, error: allowed.error };
};

const publish = (caller: KnowledgeCaller, proposal: ProposalRow): Result<StoredItem> => {
  const { organizationId, viewerId, authMethod } = caller;
  const { kind, slug, title: name, body, folderId, itemId, currentName, currentBody } = proposal;
  if (isStale(proposal)) return fail("VERSION_CONFLICT");
  if ([currentName, currentBody].some((text) => text !== null && !isSafeText(text))) {
    return fail("FORBIDDEN", REDACTED_CONTENT_MESSAGE);
  }
  const author = authorStillWrites(organizationId, proposal);
  if (author.error) return author;
  if (!itemId) {
    const sharing = newItemVisibility(caller, "shared");
    if (sharing.error) return sharing;
  }
  const approved = new Reviewed();
  const created = { slug, name, description: "", body, visibility: "shared" as const };
  const written =
    kind === "memory"
      ? itemId
        ? updateMemory(organizationId, slug, { name, body }, viewerId, authMethod, approved)
        : createMemory(
            organizationId,
            { ...created, type: "project", pinned: false, folderId },
            null,
            viewerId,
            approved,
          )
      : itemId
        ? updateSkill(organizationId, slug, { name, body }, viewerId, approved)
        : createSkill(organizationId, { ...created, enabled: true, files: [] }, viewerId, approved);
  return written.error ? { data: null, error: written.error } : findItem(caller, kind, slug);
};

const allowChange = (
  caller: KnowledgeCaller,
  proposal: ProposalRow,
  rights: KnowledgeRights,
  { action, updatedAt }: ChangeProposalInput,
  decides: boolean,
): Result<null> => {
  if (decides && proposal.author) return fail("FORBIDDEN", OWN_PROPOSAL_MESSAGE);
  if (decides ? !proposal.review : !proposal.author) return fail("FORBIDDEN");
  if (!decides && !isReachable(proposal, rights)) return fail("FORBIDDEN", WRITTEN_BY_PERSON_MESSAGE);
  if (proposal.updatedAt !== updatedAt) return fail("VERSION_CONFLICT");
  const writes = ensurePermission(caller.organizationId, caller.viewerId, writePermission(proposal.kind));
  if (writes.error) return writes;
  if (action !== "submit") return ok(null);
  const sharing = newItemVisibility(caller, "shared");
  return sharing.error ? sharing : ok(null);
};

interface NextProposal {
  state: KnowledgeProposal["state"];
  revision: number | null;
  item: StoredItem | null;
}

const nextProposal = (
  caller: KnowledgeCaller,
  proposal: ProposalRow,
  { action, baseRevision }: ChangeProposalInput,
): Result<NextProposal> => {
  const { state, currentRevision } = proposal;
  const unchanged = { revision: proposal.baseRevision, item: null };
  const pending = state === "pending";
  if (!pending && state !== "draft") return fail("VERSION_CONFLICT");
  if (action === "withdraw") return ok({ ...unchanged, state: "withdrawn" });
  if (action === "edit") {
    if (baseRevision !== undefined && baseRevision !== currentRevision) return fail("VERSION_CONFLICT");
    return ok({ ...unchanged, state: "draft", revision: baseRevision ?? proposal.baseRevision });
  }
  if (action === "submit") {
    return pending || isStale(proposal) ? fail("VERSION_CONFLICT") : ok({ ...unchanged, state: "pending" });
  }
  if (!pending) return fail("VERSION_CONFLICT");
  if (action === "reject") return ok({ ...unchanged, state: "rejected" });
  const item = publish(caller, proposal);
  return item.error ? item : ok({ state: "approved", revision: proposal.baseRevision, item: item.data });
};

const allowAgentDecision = ({ organizationId, viewerId }: KnowledgeCaller): Result<null> => {
  const governed = findAgentGovernance(organizationId);
  if (governed.error) return governed;
  if (!governed.data) return fail("AGENT_GOVERNANCE_DISABLED");
  const allowed = ensurePermission(organizationId, viewerId, "approvals.agent", APPROVAL_AGENT_FORBIDDEN_MESSAGE);
  return allowed.error ? allowed : ok(null);
};

const applyChange = (
  caller: KnowledgeCaller,
  id: string,
  input: ChangeProposalInput,
  decides: boolean,
): Result<KnowledgeProposal> => {
  const rights = rightsOf(caller);
  if (rights.error) return rights;
  if (decides && !rights.data.human) {
    const agent = allowAgentDecision(caller);
    if (agent.error) return agent;
  }
  const proposal = findProposal(caller, rights.data, id);
  if (!proposal) return missing();
  const allowed = allowChange(caller, proposal, rights.data, input, decides);
  if (allowed.error) return allowed;
  const next = nextProposal(caller, proposal, input);
  if (next.error) return next;
  const { state, item, revision } = next.data;
  if (!updateProposal(caller, proposal, input, { ...next.data, decided: decides })) return fail("VERSION_CONFLICT");
  const target = item ?? (proposal.itemId ? (findItem(caller, proposal.kind, proposal.slug).data ?? null) : null);
  recordEvent(caller, {
    event: "review",
    outcome: state,
    itemId: target?.id ?? null,
    revision: item?.revision ?? revision,
    audience: target?.audience ?? null,
    subject: id,
  });
  return readView(caller, rights.data, id);
};

export const changeProposal = (
  caller: KnowledgeCaller,
  id: string,
  input: ChangeProposalInput,
): Result<KnowledgeProposal> => {
  const decides = input.action === "approve" || input.action === "reject";
  const changed = transact(() => applyChange(caller, id, input, decides));
  if (!decides || !changed.error || !DENIED_CODES.includes(changed.error.code)) return changed;
  const subject = knowledgeIdSchema.safeParse(id).success ? id : null;
  const recorded = reading(() => {
    recordEvent(caller, { event: "review", outcome: "denied", itemId: null, subject });
    return ok(null);
  });
  if (recorded.error) console.error(`[${recorded.error.code}] denied review was not recorded`);
  return changed;
};
