import { Copy01Icon, NotEqualSignCircleIcon } from "@hugeicons/core-free-icons";
import type { KnowledgeConflict } from "@runelay/shared";
import type { MessageKey } from "@/lib/i18n/translate";
import { INK } from "./ink";

export const CONFLICT_KINDS = {
  conflict: {
    icon: NotEqualSignCircleIcon,
    ink: INK.destructive,
    surface: "bg-destructive/10",
    label: "knowledge.conflictKinds.conflict",
  },
  repeated: {
    icon: Copy01Icon,
    ink: INK.warning,
    surface: "bg-warning/15",
    label: "knowledge.conflictKinds.repeated",
  },
} as const;

export const CONFLICT_WHY: Record<KnowledgeConflict["reason"], MessageKey> = {
  conflict: "knowledge.conflictWhy.conflict",
  duplicate: "knowledge.conflictWhy.duplicate",
  similar_title: "knowledge.conflictWhy.title",
};

export const conflictKind = (reason: KnowledgeConflict["reason"]) =>
  CONFLICT_KINDS[reason === "conflict" ? "conflict" : "repeated"];
