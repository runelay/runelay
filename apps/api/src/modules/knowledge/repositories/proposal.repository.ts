import type { ChangeProposalInput, CreateProposalInput, KnowledgeProposal, ListProposalsInput } from "@runelay/shared";
import { db } from "@/db/connection";
import { COUNT_LIMIT } from "@/modules/knowledge/constants/knowledge.constants";
import { accessBindings, type Bindings, originOf, pageRows } from "@/modules/knowledge/repositories/item.repository";
import type { KnowledgeRights } from "@/modules/knowledge/services/access.service";
import type { KnowledgeCaller, ProposalRow, StoredItem } from "@/modules/knowledge/types/knowledge.types";
import { VISIBLE_ITEMS } from "@/modules/knowledge/utils/access-sql";
import { folderVisibleTo } from "@/modules/memory-folders/utils/folder-access";
import { memberCan } from "@/modules/organizations/utils/member-can";
import { SQL_NOW } from "@/shared/constants/sql.constants";

const publishedBody = (table: "memories" | "skills") =>
  `(SELECT body FROM ${table} WHERE organization_id = d.organization_id AND slug = v.slug)`;

const inVisibleFolder = (viewer: string) => `(d.folder_id IS NULL OR EXISTS (SELECT 1 FROM memory_folders filed
  WHERE filed.organization_id = d.organization_id AND filed.id = d.folder_id AND ${folderVisibleTo("filed", viewer)}))`;

const PROPOSALS = `WITH ${VISIBLE_ITEMS}, drafts AS (
  SELECT d.id, d.organization_id AS organizationId, d.author_id AS authorId, d.origin, d.kind, d.slug, d.title, d.body,
    d.reason, d.folder_id AS folderId, d.item_id AS itemId, d.base_revision AS baseRevision, d.state,
    d.reviewer_id AS reviewerId, d.reviewer_origin AS reviewerOrigin, d.created_at AS createdAt,
    d.updated_at AS updatedAt, d.author_id = $viewer AS author,
    CASE d.kind WHEN 'memory' THEN $reviewsMemories ELSE $reviewsSkills END AS review,
    (SELECT CASE WHEN up.id IS NULL THEN f.name ELSE up.name || ' / ' || f.name END FROM memory_folders f
      LEFT JOIN memory_folders up ON up.organization_id = f.organization_id AND up.id = f.parent_id
      WHERE f.organization_id = d.organization_id AND f.id = d.folder_id) AS folder,
    CASE WHEN d.item_id = v.id THEN v.name END AS currentName,
    CASE WHEN d.item_id = v.id THEN v.revision END AS currentRevision,
    CASE WHEN d.item_id IS NULL THEN NULL WHEN v.kind = 'memory' THEN ${publishedBody("memories")}
      WHEN v.kind = 'skill' THEN ${publishedBody("skills")} END AS currentBody,
    (d.item_id IS NULL AND v.id IS NOT NULL) AS collision, COALESCE(v.pinned, 0) AS pinned
  FROM knowledge_proposals d LEFT JOIN visible_items v ON v.kind = d.kind AND v.slug = d.slug
  WHERE d.organization_id = $organization AND ${inVisibleFolder("$viewer")}
    AND (d.item_id IS NULL OR (d.item_id = v.id AND v.audience = d.audience AND v.owner_user_id IS NULL
      AND v.folder_id IS d.folder_id)))
  SELECT * FROM drafts WHERE (author OR (review AND state IN ('pending', 'approved', 'rejected')))`;

const proposalBindings = (caller: KnowledgeCaller, { reviews, has }: KnowledgeRights) => ({
  ...accessBindings(caller),
  reviewsMemories: reviews && has("memories.write") ? 1 : 0,
  reviewsSkills: reviews && has("skills.write") ? 1 : 0,
});

export const findProposal = (caller: KnowledgeCaller, rights: KnowledgeRights, id: string) =>
  db.query<ProposalRow, Bindings>(`${PROPOSALS} AND id = $id`).get({ ...proposalBindings(caller, rights), id });

export const pageProposals = (
  caller: KnowledgeCaller,
  rights: KnowledgeRights,
  { kind, state, q = "", cursor, limit }: ListProposalsInput,
) =>
  pageRows<ProposalRow>(
    `${PROPOSALS} AND ($kind IS NULL OR kind = $kind) AND ($state IS NULL OR state = $state)
       AND instr(lower(title || ' ' || slug || ' ' || reason), lower($q)) > 0`,
    { ...proposalBindings(caller, rights), kind: kind ?? null, state: state ?? null, q },
    "(state = 'pending') DESC, updatedAt DESC, id DESC",
    { cursor, limit },
  );

export const countPending = (caller: KnowledgeCaller, rights: KnowledgeRights) =>
  db
    .query<{ total: number }, Bindings>(
      `SELECT COUNT(*) AS total FROM (SELECT 1 FROM (${PROPOSALS}) WHERE state = 'pending' LIMIT $limit)`,
    )
    .get({ ...proposalBindings(caller, rights), limit: COUNT_LIMIT })?.total ?? 0;

const REVIEWER = `EXISTS (SELECT 1 FROM member candidate
  WHERE candidate.organizationId = d.organizationId AND candidate.userId <> d.authorId
    AND ${memberCan("candidate.organizationId", "candidate.userId", "knowledge.review")}
    AND CASE d.kind WHEN 'skill' THEN ${memberCan("candidate.organizationId", "candidate.userId", "skills.write")}
      ELSE ${memberCan("candidate.organizationId", "candidate.userId", "memories.write")} END
    AND (d.folderId IS NULL OR EXISTS (SELECT 1 FROM memory_folders filed
      WHERE filed.organization_id = d.organizationId AND filed.id = d.folderId
        AND ${folderVisibleTo("filed", "candidate.userId")})))`;

export const countUnreviewed = (caller: KnowledgeCaller, rights: KnowledgeRights) => {
  const counts = db
    .query<{ pending: number; unreviewed: number }, Bindings>(
      `SELECT COUNT(*) AS pending, COUNT(*) FILTER (WHERE $manages AND NOT ${REVIEWER}) AS unreviewed
       FROM (${PROPOSALS}) d WHERE d.state = 'pending'`,
    )
    .get({ ...proposalBindings(caller, rights), manages: rights.has("members.manage") ? 1 : 0 });
  return { pending: counts?.pending ?? 0, unreviewed: counts?.unreviewed ?? 0 };
};

export const findSameDraft = (caller: KnowledgeCaller, input: CreateProposalInput, target: StoredItem | null) =>
  db
    .query<{ id: string }, Bindings>(
      `SELECT id FROM knowledge_proposals
       WHERE organization_id = $organization AND author_id = $viewer AND origin = $origin AND agent_id IS $agent
         AND kind = $kind AND slug = $slug AND item_id IS $item AND audience IS $audience AND folder_id IS $folder
         AND base_revision IS $revision AND title = $title AND body = $body AND state IN ('draft', 'pending') LIMIT 1`,
    )
    .get(draftBindings(caller, input, target))?.id ?? null;

const draftBindings = (caller: KnowledgeCaller, input: CreateProposalInput, target: StoredItem | null): Bindings => ({
  organization: caller.organizationId,
  viewer: caller.viewerId,
  origin: originOf(caller),
  agent: caller.apiKeyId,
  kind: input.kind,
  slug: input.slug,
  item: target?.id ?? null,
  audience: target?.audience ?? null,
  folder: input.folderId ?? null,
  revision: input.baseRevision ?? null,
  title: input.title,
  body: input.body,
});

export const insertDraft = (caller: KnowledgeCaller, input: CreateProposalInput, target: StoredItem | null) => {
  const id = crypto.randomUUID().replaceAll("-", "");
  db.query(
    `INSERT INTO knowledge_proposals (organization_id, id, author_id, origin, agent_id, kind, slug, item_id,
       base_revision, audience, folder_id, title, body, reason, state, created_at, updated_at)
     VALUES ($organization, $id, $viewer, $origin, $agent, $kind, $slug, $item, $revision, $audience, $folder, $title,
       $body, $reason, 'draft', ${SQL_NOW}, ${SQL_NOW})`,
  ).run({ ...draftBindings(caller, input, target), id, reason: input.reason });
  return id;
};

export const updateProposal = (
  caller: KnowledgeCaller,
  proposal: ProposalRow,
  input: ChangeProposalInput,
  next: { state: KnowledgeProposal["state"]; revision: number | null; decided: boolean; item: StoredItem | null },
) => {
  const at = new Date(Math.max(Date.now(), Date.parse(proposal.updatedAt) + 1)).toISOString();
  return db
    .query(
      `UPDATE knowledge_proposals SET title = COALESCE($title, title), body = COALESCE($body, body),
         reason = COALESCE($reason, reason), item_id = COALESCE($item, item_id), audience = COALESCE($audience, audience),
         base_revision = $revision, state = $state, reviewer_id = $reviewer, reviewer_origin = $origin,
         reviewer_agent_id = $agent, updated_at = $at
       WHERE organization_id = $organization AND id = $id AND updated_at = $updatedAt AND state = $previous`,
    )
    .run({
      title: input.title ?? null,
      body: input.body ?? null,
      reason: input.reason ?? null,
      item: next.item?.id ?? null,
      audience: next.item?.audience ?? null,
      revision: next.revision,
      state: next.state,
      reviewer: next.decided ? caller.viewerId : null,
      origin: next.decided ? originOf(caller) : null,
      agent: next.decided ? caller.apiKeyId : null,
      at,
      organization: caller.organizationId,
      id: proposal.id,
      updatedAt: proposal.updatedAt,
      previous: proposal.state,
    }).changes;
};
