import type { KnowledgeConflict } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { conflictKind } from "./conflict-kind";
import { StatusBadge } from "./status-badge";

export function ConflictBadge({ reason }: Pick<KnowledgeConflict, "reason">) {
  const t = useT();
  const { label, ...look } = conflictKind(reason);
  return <StatusBadge {...look} label={t(label)} />;
}
