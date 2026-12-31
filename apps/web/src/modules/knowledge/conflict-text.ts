import { proposalDiff } from "./proposal-diff";

export type ConflictChoice = "left" | "right" | "both";

export interface ConflictChunk {
  id: number;
  same: boolean;
  left: string[];
  right: string[];
}

export type ConflictChoices = Record<number, ConflictChoice | undefined>;

export function conflictChunks(left: string, right: string) {
  const chunks: ConflictChunk[] = [];
  const add = (chunk: Omit<ConflictChunk, "id">) => chunks.push({ id: chunks.length, ...chunk });
  for (const { kind, lines, paired = [] } of proposalDiff(left, right)) {
    if (kind === "same") add({ same: true, left: lines, right: lines });
    else if (kind === "removed") add({ same: false, left: lines, right: paired });
    else if (!paired.length) add({ same: false, left: [], right: lines });
  }
  return chunks;
}

const chosenLines = ({ left, right }: ConflictChunk, choice: ConflictChoice | undefined) => {
  if (choice === "left") return left;
  return choice === "right" ? right : [...left, ...right];
};

export const mergedText = (chunks: ConflictChunk[], choices: ConflictChoices) =>
  chunks.flatMap((chunk) => (chunk.same ? chunk.left : chosenLines(chunk, choices[chunk.id]))).join("\n");
