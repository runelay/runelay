import type { KnowledgeItem, MemoryView } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { SearchField } from "@/components/ui/form/search-field";
import { Select } from "@/components/ui/form/select";
import { api } from "@/lib/api-client";
import { useT } from "@/lib/i18n";
import { memoryQuery } from "@/modules/memory/api/memories.api";
import { useChange, useItem } from "./api";
import { canReplace, segment } from "./model";
import { Notice } from "./notice";
import { Records } from "./records";
import { SourceLink } from "./source-link";

const actions = ["supersede", "confirm", "review", "exception", "archive"] as const;

interface DecisionProps {
  item: KnowledgeItem;
  memory: MemoryView;
  reviewed: boolean;
  onSaved: () => void;
}

export function Decision({ item, memory, reviewed, onSaved }: DecisionProps) {
  const t = useT();
  const [chosen, setChosen] = useState<(typeof actions)[number]>("supersede");
  const action = reviewed ? "confirm" : chosen;
  const [selected, setSelected] = useState<KnowledgeItem>();
  const slug = selected?.slug ?? "";
  const [reason, setReason] = useState("");
  const [until, setUntil] = useState("");
  const [q, setQuery] = useState("");
  const pair = action === "supersede" || action === "exception";
  const target = useItem("memory", slug, pair);
  const other = useQuery({ ...memoryQuery(slug), enabled: pair && !!slug });
  const candidate = target.data?.item;
  const valid =
    !pair ||
    !!(
      slug &&
      candidate &&
      !target.isError &&
      !other.isError &&
      other.data?.visibility === memory.visibility &&
      selected?.id === candidate.id &&
      selected.revision === candidate.revision &&
      canReplace(item, candidate, action === "exception")
    );
  const save = useChange(
    () =>
      api.post<KnowledgeItem>(`/memories/${segment(item.slug)}/decision`, {
        action,
        reason: reason.trim(),
        revision: item.revision,
        itemId: item.id,
        ...(pair ? { target: slug, targetId: candidate?.id, targetRevision: candidate?.revision } : {}),
        ...(action === "exception" ? { until: new Date(until).toISOString() } : {}),
      }),
    onSaved,
  );
  return (
    <form
      className="grid min-w-0 gap-3 text-[13px]"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && reason.trim() && !save.isPending) save.mutate();
      }}
    >
      {reviewed ? (
        <p className="text-pretty text-muted-foreground">{t("errors.known.decisionNeedsReview")}</p>
      ) : (
        <Select<(typeof actions)[number]>
          label={t("knowledge.decision")}
          value={action}
          onChange={(next) => {
            setChosen(next);
            setSelected(undefined);
          }}
          options={actions.map((value) => ({
            value,
            label: t(value === "review" ? "knowledge.reviewAction" : `knowledge.${value}`),
          }))}
        />
      )}
      {pair && (
        <div className="grid gap-2">
          <p>{t(action === "exception" ? "knowledge.selectBase" : "knowledge.selectTarget")}</p>
          {!slug ? (
            <div className="grid gap-2">
              <SearchField value={q} placeholder={t("knowledge.search")} onSearch={setQuery} />
              <Records<KnowledgeItem>
                path={`/memories/${segment(item.slug)}/decision-targets`}
                filters={{ q, action }}
                identify={(row) => row.slug}
                empty={t("knowledge.noTargets")}
              >
                {(row) => (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <SourceLink {...row} />
                    <Button type="button" variant="glass" onClick={() => setSelected(row)}>
                      {t("knowledge.choose")}
                    </Button>
                  </div>
                )}
              </Records>
            </div>
          ) : (
            <div className="grid gap-2">
              <Button
                className="justify-self-start"
                type="button"
                variant="glass"
                onClick={() => setSelected(undefined)}
              >
                {t("knowledge.change")}
              </Button>
              {target.isError || !candidate ? (
                <Notice query={target} />
              ) : other.isError || !other.data ? (
                <Notice query={other} />
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {[memory, other.data].map((row) => (
                    <div className="min-w-0 rounded-lg bg-muted/40 p-3" key={row.slug}>
                      <SourceLink
                        kind="memory"
                        {...row}
                        revision={row === memory ? item.revision : candidate.revision}
                      />
                      <p className="max-h-48 overflow-auto whitespace-pre-wrap">{row.body}</p>
                    </div>
                  ))}
                  {!valid && <p role="alert">{t("knowledge.invalidTarget")}</p>}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {action === "exception" && (
        <Field label={t("knowledge.until")}>
          <Input type="datetime-local" required value={until} onChange={(e) => setUntil(e.target.value)} />
        </Field>
      )}
      <Field label={t("knowledge.reason")}>
        <Input required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <Button
        type="submit"
        className="justify-self-start"
        disabled={!valid || !reason.trim() || (action === "exception" && !until)}
        loading={save.isPending}
      >
        {t(reviewed ? "knowledge.confirm" : "knowledge.apply")}
      </Button>
    </form>
  );
}
