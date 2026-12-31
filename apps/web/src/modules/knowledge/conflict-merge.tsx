import type { KnowledgeConflictPair } from "@runelay/shared";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Field } from "@/components/ui/form/field";
import { Select } from "@/components/ui/form/select";
import { Textarea } from "@/components/ui/form/textarea";
import { maskName, useNamesHidden } from "@/lib/hidden-names";
import { useT } from "@/lib/i18n";
import { ConflictNumber } from "./conflict-number";
import { ConflictPropose } from "./conflict-propose";
import type { ConflictOutcome } from "./use-resolve-conflict";

interface ConflictMergeProps {
  pair: KnowledgeConflictPair;
  text: string;
  waiting: number;
  edited: boolean;
  saving: boolean;
  outdated: boolean;
  onEdit: (text: string | null) => void;
  onRestart: () => void;
  onCancel: () => void;
  onSave: (outcome: ConflictOutcome) => void;
}

const newest = ({ conflict: { item, other }, canKeepItem, canKeepOther, blocked }: KnowledgeConflictPair) => {
  if (!blocked && canKeepItem !== canKeepOther) return canKeepItem ? item.id : other.id;
  return item.updatedAt > other.updatedAt ? item.id : other.id;
};

export function ConflictMerge({
  pair,
  text,
  waiting,
  edited,
  saving,
  outdated,
  onEdit,
  onRestart,
  onCancel,
  onSave,
}: ConflictMergeProps) {
  const t = useT();
  const hidden = useNamesHidden();
  const { item, other } = pair.conflict;
  const proposing = pair.blocked === "review";
  const [keepId, setKeepId] = useState(() => newest(pair));
  const [keep, drop] = keepId === item.id ? [item, other] : [other, item];
  const ready = waiting === 0 && !!text.trim() && !outdated;
  const options = [
    { value: item.id, label: item.name, number: 1 as const, can: proposing || pair.canKeepItem },
    { value: other.id, label: other.name, number: 2 as const, can: proposing || pair.canKeepOther },
  ];
  return (
    <>
      {outdated ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg bg-warning/10 px-3 py-2 text-xs">
          <p className="min-w-0 flex-1">{t("knowledge.mergeOutdated")}</p>
          <Button type="button" size="sm" variant="glass" className="max-sm:h-11" onClick={onRestart}>
            {t("knowledge.mergeRestart")}
          </Button>
        </div>
      ) : (
        waiting === 0 && (
          <div className="grid gap-2">
            <Field label={t("knowledge.mergeResult")}>
              <Textarea
                value={text}
                maxLength={100_000}
                className="min-h-52 resize-y"
                onChange={(event) => onEdit(event.target.value)}
              />
            </Field>
            {edited && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="justify-self-start max-sm:h-11"
                onClick={() => onEdit(null)}
              >
                {t("knowledge.mergeBack")}
              </Button>
            )}
          </div>
        )
      )}
      <div className="flex flex-wrap items-center gap-2">
        <p role="status" className="min-w-0 flex-1 text-[13px] text-muted-foreground max-sm:basis-full">
          {t(waiting ? "knowledge.mergeWaiting" : "knowledge.mergeReady", { count: waiting })}
        </p>
        <Select
          label={t("knowledge.mergeInto")}
          value={keepId}
          onChange={setKeepId}
          className="max-sm:h-11 sm:w-56"
          leading={<ConflictNumber value={keepId === item.id ? 1 : 2} />}
          options={options.map(({ value, label, number, can }) => ({
            value,
            label: hidden ? maskName(label) : label,
            icon: <ConflictNumber value={number} />,
            disabled: !can,
          }))}
        />
        <Button type="button" variant="ghost" className="max-sm:h-11" disabled={saving} onClick={onCancel}>
          {t("common.actions.cancel")}
        </Button>
        {proposing ? (
          <ConflictPropose item={keep} body={text} disabled={!ready} />
        ) : (
          <Button
            type="button"
            className="max-sm:h-11 max-sm:flex-1"
            disabled={!ready}
            loading={saving}
            onClick={() => onSave({ keep, drop, body: text })}
          >
            {t("knowledge.mergeSave")}
          </Button>
        )}
      </div>
    </>
  );
}
