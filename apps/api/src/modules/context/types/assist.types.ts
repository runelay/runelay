import type { AssistHit, ContextHitView } from "@runelay/shared";

export interface AssistCandidate {
  id: string;
  revision: number;
  confirmedAt: string | null;
  topic: string | null;
  signal: number | null;
  exceptionFor: string | null;
  hit: ContextHitView;
}

export interface Qualifications {
  format: number;
  shift: number;
}

export interface ScoredCandidate extends AssistCandidate {
  score: number;
  reason: AssistHit["reason"];
  qualifications: Qualifications;
}
