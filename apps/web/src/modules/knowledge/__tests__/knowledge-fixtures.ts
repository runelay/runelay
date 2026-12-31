import {
  appError,
  type ErrorCode,
  type KnowledgeConflict,
  type KnowledgeConflictPair,
  type KnowledgeConflictSide,
  type KnowledgeItem,
  type KnowledgeProposal,
  type KnowledgeProposalSummary,
  type MeView,
  type TeamPermission,
} from "@runelay/shared";

export const meWith = (permissions: TeamPermission[]): MeView => ({
  user: { id: "bia", name: "Bia", email: "bia@one.test", image: null },
  organization: { id: "o1", name: "Workshop", slug: "workshop", logo: null, role: "member", permissions },
  organizations: [],
});

export const pageOf = <T>(items: T[]) => ({ items, total: items.length, nextCursor: null });

export const refused = (code: ErrorCode) => {
  const error = appError(code);
  return Response.json({ data: null, error }, { status: error.status });
};

export const itemOf = (id: string, name: string): KnowledgeItem => ({
  id,
  kind: "memory",
  slug: `${id}-slug`,
  name,
  revision: 2,
  status: "current",
  pinned: false,
  enabled: true,
  folderId: null,
  confirmedAt: null,
  confirmedBy: null,
  validUntil: null,
  rationale: null,
  successorSlug: null,
  exceptionSlug: null,
});

const sideOf = (id: string, name: string): KnowledgeConflictSide => ({
  ...itemOf(id, name),
  updatedAt: "2026-12-20T10:00:00.000Z",
  editorName: "Caio",
  editedByAgent: false,
});

export const CONFLICT: KnowledgeConflict = {
  item: sideOf("monday", "Deploy on Monday"),
  other: { ...sideOf("friday", "Deploy on Friday"), revision: 5 },
  reason: "conflict",
  canDismiss: true,
};

export const PAIR: KnowledgeConflictPair = {
  conflict: CONFLICT,
  itemBody: "Before the deploy\nMonday only",
  otherBody: "Before the deploy\nFriday only",
  canKeepItem: true,
  canKeepOther: true,
  canMerge: true,
  blocked: null,
  position: 1,
  total: 1,
  previous: null,
  next: null,
};

export const PROPOSAL: KnowledgeProposal = {
  id: "first",
  kind: "memory",
  slug: "notice",
  title: "Notify the customer",
  reason: "Avoid duplicates",
  body: "One reminder",
  state: "pending",
  baseRevision: 2,
  authorId: "caio",
  reviewerId: null,
  reviewerOrigin: null,
  origin: "human",
  folderId: null,
  folder: null,
  createdAt: "2026-12-10T10:00:00.000Z",
  updatedAt: "2026-12-11T10:00:00.000Z",
  canEdit: false,
  canReview: true,
  stale: false,
  before: { name: "Reminder", body: "Two reminders", revision: 2, redacted: false },
};

export const listed = ({ before, ...row }: KnowledgeProposal): KnowledgeProposalSummary => ({
  ...row,
  before: before && { name: before.name, revision: before.revision, redacted: before.redacted },
});
