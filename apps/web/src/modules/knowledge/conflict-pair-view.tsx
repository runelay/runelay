import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import type { KnowledgeConflictIds, KnowledgeConflictPair } from "@runelay/shared";
import { useNavigate } from "@tanstack/react-router";
import { useDeferredValue, useMemo, useState } from "react";
import { IconAction } from "@/components/ui/action/icon-action";
import { PageHeader } from "@/components/ui/display/page-header";
import { useT } from "@/lib/i18n";
import type { MessageKey } from "@/lib/i18n/translate";
import { useCan } from "@/modules/teams/hooks/use-can";
import { ConflictBar } from "./conflict-bar";
import { ConflictChoiceRow } from "./conflict-choice-row";
import { ConflictDiff } from "./conflict-diff";
import { CONFLICT_WHY, conflictKind } from "./conflict-kind";
import { ConflictMerge } from "./conflict-merge";
import { rememberPair } from "./conflict-return";
import type { ConflictSearch } from "./conflict-search";
import { ConflictSide } from "./conflict-side";
import { type ConflictChoice, type ConflictChoices, conflictChunks, mergedText } from "./conflict-text";
import { LibraryRowsSkeleton } from "./library-rows";
import { onPairKeys } from "./pair-keys";
import { useDismissConflict } from "./use-dismiss-conflict";
import { useResolveConflict } from "./use-resolve-conflict";

const BLOCKED: Record<NonNullable<KnowledgeConflictPair["blocked"]>, MessageKey> = {
  pinned: "knowledge.blockedPair.pinned",
  review: "knowledge.blockedPair.review",
  permission: "knowledge.blockedPair.permission",
  exception: "knowledge.blockedPair.exception",
};

const revisionsOf = ({ conflict: { item, other } }: KnowledgeConflictPair) => `${item.revision}:${other.revision}`;

interface Merge {
  pair: KnowledgeConflictPair;
  choices: ConflictChoices;
  text: string | null;
}

interface ConflictPairViewProps {
  pair: KnowledgeConflictPair;
  search: ConflictSearch;
}

export function ConflictPairView({ pair, search }: ConflictPairViewProps) {
  const t = useT();
  const navigate = useNavigate();
  const canWrite = useCan("memories.write");
  const canPropose = canWrite;
  const [merge, setMerge] = useState<Merge | null>(null);
  const shown = merge?.pair ?? pair;
  const { conflict, itemBody, otherBody } = shown;
  const { previous, next, position, total, blocked } = pair;
  const chunks = useMemo(() => conflictChunks(itemBody, otherBody), [itemBody, otherBody]);
  const drawn = useDeferredValue(chunks, null);
  const differences = chunks.filter(({ same }) => !same);
  const { label } = conflictKind(conflict.reason);

  const go = (target: KnowledgeConflictIds | null) => {
    if (!target) return navigate({ to: "/memory", search: { view: "conflicts", ...search }, replace: true });
    rememberPair(target);
    return navigate({ to: "/memory/conflicts/$itemId/$otherId", params: { ...target }, search, replace: true });
  };
  const leave = () => go(next ?? previous);
  const resolve = useResolveConflict(leave);
  const dismiss = useDismissConflict(conflict);
  const busy = resolve.isPending || dismiss.isPending;

  const start = () => setMerge({ pair, choices: {}, text: null });
  const choose = (choice: ConflictChoice, ids: number[]) =>
    setMerge(
      (current) =>
        current && {
          ...current,
          choices: { ...current.choices, ...Object.fromEntries(ids.map((id) => [id, choice])) },
        },
    );
  const picked = merge ? differences.map(({ id }) => merge.choices[id]) : [];
  const every = picked.every((choice) => choice === picked[0]) ? picked[0] : undefined;
  const canMerge = differences.length > 0 && (blocked === "review" ? canPropose : pair.canMerge);
  const hint = blocked
    ? BLOCKED[blocked]
    : pair.canKeepItem && pair.canKeepOther
      ? "knowledge.keepHint"
      : "knowledge.blockedPair.base";

  return (
    <div
      ref={onPairKeys({ ArrowLeft: -1, k: -1, ArrowRight: 1, j: 1 }, (step) => {
        const target = step === 1 ? next : previous;
        if (target && !merge && !busy) void go(target);
      })}
      className="flex min-w-0 flex-col gap-3 lg:gap-4"
    >
      <PageHeader
        title={t(label)}
        description={t(CONFLICT_WHY[conflict.reason])}
        actions={
          !merge &&
          (previous || next) && (
            <div className="flex items-center gap-1 max-lg:w-full">
              <span className="px-1 text-[13px] text-muted-foreground tabular-nums max-lg:flex-1">
                {position === null
                  ? t("knowledge.pairsLeft", { count: total })
                  : t("knowledge.pairPosition", { position, total })}
              </span>
              <IconAction
                icon={ArrowLeft01Icon}
                label={t("knowledge.previousPair")}
                className="max-sm:size-11"
                disabled={!previous || busy}
                onClick={() => void go(previous)}
              />
              <IconAction
                icon={ArrowRight01Icon}
                label={t("knowledge.nextPair")}
                className="max-sm:size-11"
                disabled={!next || busy}
                onClick={() => void go(next)}
              />
            </div>
          )
        }
      />
      <div className="min-w-0 rounded-xl bg-muted/60 p-1 dark:bg-card">
        <div className="grid sm:grid-cols-2">
          <ConflictSide side={conflict.item} number={1} />
          <ConflictSide side={conflict.other} number={2} />
        </div>
        <div className="min-w-0 overflow-hidden rounded-lg bg-background shadow-xs dark:bg-muted/40">
          {merge && differences.length > 1 && (
            <ConflictChoiceRow
              label={t("knowledge.everyDifference")}
              choice={every}
              locked={merge.text !== null}
              onChoose={(choice) =>
                choose(
                  choice,
                  differences.map(({ id }) => id),
                )
              }
            />
          )}
          {drawn ? (
            <ConflictDiff
              chunks={drawn}
              choices={merge?.choices}
              locked={!!merge && merge.text !== null}
              onChoose={merge ? (id, choice) => choose(choice, [id]) : undefined}
            />
          ) : (
            <LibraryRowsSkeleton compact />
          )}
        </div>
      </div>
      {merge ? (
        <ConflictMerge
          key={revisionsOf(merge.pair)}
          pair={merge.pair}
          text={merge.text ?? mergedText(chunks, merge.choices)}
          waiting={picked.filter((choice) => !choice).length}
          edited={merge.text !== null}
          saving={resolve.isPending}
          outdated={revisionsOf(merge.pair) !== revisionsOf(pair)}
          onEdit={(text) => setMerge({ ...merge, text })}
          onRestart={start}
          onCancel={() => setMerge(null)}
          onSave={(outcome) => resolve.mutate(outcome)}
        />
      ) : (
        <>
          <p className="text-xs text-pretty text-muted-foreground">{t(hint)}</p>
          {(!blocked || conflict.canDismiss || canMerge) && (
            <ConflictBar
              pair={pair}
              keeping={resolve.isPending ? resolve.variables.keep.id : undefined}
              dismissing={dismiss.isPending}
              onKeep={(keep, drop) => resolve.mutate({ keep, drop })}
              onDismiss={() => dismiss.mutate(undefined, { onSuccess: () => void leave() })}
              onMerge={canMerge ? start : undefined}
            />
          )}
        </>
      )}
    </div>
  );
}
