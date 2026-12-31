import type { z } from "zod";
import type { ContextHitView } from "../context/context.types";
import type { SkillFileView } from "../skills/skill.types";
import type {
  assistSchema,
  changeProposalSchema,
  createProposalSchema,
  decisionTargetsSchema,
  dismissConflictSchema,
  knowledgeConflictPairSchema,
  knowledgeConflictsSchema,
  knowledgeDecisionSchema,
  knowledgeKindSchema,
  knowledgeNetworkSchema,
  knowledgeSettingsSchema,
  knowledgeTimelineSchema,
  listProposalsSchema,
  listResponsibilitiesSchema,
  resolveConflictSchema,
  restoreSkillSchema,
  skillResponsibilitySchema,
} from "./knowledge.schema";

export type KnowledgeKind = z.infer<typeof knowledgeKindSchema>;
export type KnowledgeSettingsInput = z.infer<typeof knowledgeSettingsSchema>;
export type KnowledgeDecisionInput = z.infer<typeof knowledgeDecisionSchema>;
export type DecisionTargetsInput = z.infer<typeof decisionTargetsSchema>;
export type KnowledgeNetworkInput = z.infer<typeof knowledgeNetworkSchema>;
export type KnowledgeConflictsInput = z.infer<typeof knowledgeConflictsSchema>;
export type KnowledgeConflictPairInput = z.infer<typeof knowledgeConflictPairSchema>;
export type DismissConflictInput = z.infer<typeof dismissConflictSchema>;
export type ResolveConflictInput = z.infer<typeof resolveConflictSchema>;
export type RestoreSkillInput = z.infer<typeof restoreSkillSchema>;
export type SkillResponsibilityInput = z.infer<typeof skillResponsibilitySchema>;
export type ListResponsibilitiesInput = z.infer<typeof listResponsibilitiesSchema>;
export type CreateProposalInput = z.infer<typeof createProposalSchema>;
export type ChangeProposalInput = z.infer<typeof changeProposalSchema>;
export type ListProposalsInput = z.infer<typeof listProposalsSchema>;
export type KnowledgeTimelineInput = z.infer<typeof knowledgeTimelineSchema>;
export type AssistInput = z.infer<typeof assistSchema>;

export interface KnowledgeCapabilities {
  requireReview: boolean;
  canReview: boolean;
  canManage: boolean;
}

export interface KnowledgeCounts {
  memories: number;
  skills: number;
  pendingProposals: number;
}

export interface KnowledgeRef {
  kind: KnowledgeKind;
  slug: string;
  revision: number;
}

export interface KnowledgeItem extends KnowledgeRef {
  id: string;
  name: string;
  status: "current" | "review" | "superseded" | "archived" | "expired";
  pinned: boolean;
  enabled: boolean;
  folderId: string | null;
  confirmedAt: string | null;
  confirmedBy: string | null;
  validUntil: string | null;
  rationale: string | null;
  successorSlug: string | null;
  exceptionSlug: string | null;
}

export interface SkillResponsibility {
  people: number;
  declaredByMe: boolean;
  canDeclare: boolean;
}

export interface SkillRequirement {
  operation: string;
  connection: string;
}

export interface KnowledgeEditor {
  editorName: string | null;
  editedByAgent: boolean;
}

export interface KnowledgeDetail extends KnowledgeEditor {
  item: KnowledgeItem;
  requirements: SkillRequirement[];
  responsibility: SkillResponsibility | null;
}

export interface AssistHit extends ContextHitView {
  id: string;
  revision: number;
  reason: "exact" | "title" | "semantic" | "source" | "terms";
  confirmedAt: string | null;
}

export interface AssistResponse {
  status: "matched" | "ambiguous" | "no_match";
  items: AssistHit[];
  excerptChars: number;
}

export interface KnowledgeProposal {
  id: string;
  kind: KnowledgeKind;
  slug: string;
  title: string;
  body: string;
  reason: string;
  folderId: string | null;
  folder: string | null;
  state: "draft" | "pending" | "approved" | "rejected" | "withdrawn";
  baseRevision: number | null;
  origin: "human" | "agent";
  authorId: string;
  reviewerId: string | null;
  reviewerOrigin: "human" | "agent" | null;
  createdAt: string;
  updatedAt: string;
  before: { name: string; body: string; revision: number; redacted: boolean } | null;
  canEdit: boolean;
  canReview: boolean;
  stale: boolean;
}

export interface KnowledgeProposalSummary extends Omit<KnowledgeProposal, "body" | "before"> {
  before: Omit<NonNullable<KnowledgeProposal["before"]>, "body"> | null;
}

export interface KnowledgeConflictSide extends KnowledgeItem, KnowledgeEditor {
  updatedAt: string;
}

export interface KnowledgeConflict {
  item: KnowledgeConflictSide;
  other: KnowledgeConflictSide;
  reason: "similar_title" | "duplicate" | "conflict";
  canDismiss: boolean;
}

export interface KnowledgeConflictIds {
  itemId: string;
  otherId: string;
}

export interface KnowledgeConflictPair {
  conflict: KnowledgeConflict;
  itemBody: string;
  otherBody: string;
  canKeepItem: boolean;
  canKeepOther: boolean;
  canMerge: boolean;
  blocked: "pinned" | "review" | "permission" | "exception" | null;
  position: number | null;
  total: number;
  previous: KnowledgeConflictIds | null;
  next: KnowledgeConflictIds | null;
}

export interface KnowledgeEdge {
  from: KnowledgeItem;
  to: KnowledgeItem;
  relation: "supersedes" | "exception";
}

export interface SkillRevision extends KnowledgeEditor {
  revision: number;
  name: string;
  description: string;
  updatedAt: string;
  fileCount: number;
}

export interface SkillSnapshot extends Pick<SkillRevision, "revision" | "name" | "description"> {
  body: string;
  files: SkillFileView[];
}

export interface KnowledgeEvent {
  id: number;
  at: string;
  event: "created" | "edited" | "decision" | "review";
  kind: KnowledgeKind | null;
  slug: string | null;
  name: string | null;
  revision: number | null;
  origin: "human" | "agent" | "server";
  outcome: string | null;
  actorId: string | null;
  actorName: string | null;
  actorImage: string | null;
  byAgent: boolean;
}

export interface KnowledgeChanges {
  created: number;
  edits: number;
}

export interface KnowledgeInsights extends KnowledgeChanges {
  days: number;
  from: string;
  to: string;
  flow: { date: string; private: number; shared: number; edits: number }[];
  library: number;
  pending: number;
  unreviewed: number;
  singleOwnerSkills: number | null;
  previous: KnowledgeChanges;
  highlights: KnowledgeEvent[];
}
