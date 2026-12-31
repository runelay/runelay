import type { KnowledgeEvent, KnowledgeItem, KnowledgeProposal, SkillRevision } from "@runelay/shared";
import type { Principal } from "@/modules/auth/types/auth.types";

export type KnowledgeCaller = Omit<Principal, "userId">;

export interface ItemRow extends Omit<KnowledgeItem, "pinned" | "enabled"> {
  audience: number;
  ownerUserId: string | null;
  pinned: 0 | 1;
  enabled: 0 | 1;
}

export interface StoredItem extends KnowledgeItem {
  audience: number;
  ownerUserId: string | null;
}

export interface PairRow {
  a: string;
  b: string;
  label: string;
}

export interface EditorRow {
  editorName: string | null;
  editedByAgent: 0 | 1;
}

export interface ConflictSideRow {
  id: string;
  updatedAt: string;
  body: string;
  editorName: string | null;
  editedByAgent: 0 | 1;
}

export interface PlaceRow {
  a: string;
  b: string;
  position: number;
  total: number;
  beforeA: string | null;
  beforeB: string | null;
  afterA: string | null;
  afterB: string | null;
}

export interface SkillVersionRow extends Omit<SkillRevision, "editedByAgent"> {
  editedByAgent: 0 | 1;
}

export interface ProposalRow extends Omit<KnowledgeProposal, "before" | "canEdit" | "canReview" | "stale"> {
  itemId: string | null;
  author: 0 | 1;
  review: 0 | 1;
  currentName: string | null;
  currentBody: string | null;
  currentRevision: number | null;
  pinned: 0 | 1;
  collision: 0 | 1;
}

export interface EventRow extends Omit<KnowledgeEvent, "byAgent"> {
  byAgent: 0 | 1;
}
