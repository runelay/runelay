import { GitMergeIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { KnowledgeConflictPair, KnowledgeConflictSide } from "@runelay/shared";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { ConflictNumber } from "./conflict-number";

interface ConflictBarProps {
  pair: KnowledgeConflictPair;
  keeping?: string;
  dismissing: boolean;
  onKeep: (keep: KnowledgeConflictSide, drop: KnowledgeConflictSide) => void;
  onDismiss: () => void;
  onMerge?: () => void;
}

export function ConflictBar({ pair, keeping, dismissing, onKeep, onDismiss, onMerge }: ConflictBarProps) {
  const t = useT();
  const { conflict, canKeepItem, canKeepOther, blocked } = pair;
  const { item, other } = conflict;
  const busy = dismissing || keeping !== undefined;
  const keep = (side: KnowledgeConflictSide, drop: KnowledgeConflictSide, number: 1 | 2, can: boolean) => (
    <Button
      type="button"
      variant="glass"
      disabled={busy || !can}
      loading={keeping === side.id}
      aria-label={`${t("knowledge.keepThis")}: ${number}. ${side.name}`}
      className="max-sm:h-11"
      onClick={() => onKeep(side, drop)}
    >
      <ConflictNumber value={number} />
      {t("knowledge.keepThis")}
    </Button>
  );
  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
      {!blocked && keep(item, other, 1, canKeepItem)}
      {!blocked && keep(other, item, 2, canKeepOther)}
      <span aria-hidden className="hidden flex-1 sm:block" />
      {conflict.canDismiss && (
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          loading={dismissing}
          className="max-sm:h-11"
          onClick={onDismiss}
        >
          {t("knowledge.dismissPair")}
        </Button>
      )}
      {onMerge && (
        <Button type="button" disabled={busy} className="max-sm:h-11" onClick={onMerge}>
          <HugeiconsIcon icon={GitMergeIcon} strokeWidth={1.8} aria-hidden />
          {t(blocked ? "knowledge.propose" : "knowledge.mergeBoth")}
        </Button>
      )}
    </div>
  );
}
