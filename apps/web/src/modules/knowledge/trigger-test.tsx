import { Add01Icon, AlertCircleIcon, Cancel01Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { AssistResponse, KnowledgeItem } from "@runelay/shared";
import { useMutation } from "@tanstack/react-query";
import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { IconAction } from "@/components/ui/action/icon-action";
import { UI_SPRING } from "@/components/ui/display/spring";
import { Input } from "@/components/ui/form/input";
import { api } from "@/lib/api-client";
import { translateError, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { triggerVerdict } from "./model";
import { SourceLink } from "./source-link";

const sides = ["should", "shouldNot"] as const;
const limit = 5;
interface Example {
  id: string;
  side: (typeof sides)[number];
  text: string;
}
const passes = (verdict: ReturnType<typeof triggerVerdict>) => verdict === "triggered" || verdict === "quiet";
const consult = async (intent: string) =>
  [intent, await api.post<AssistResponse>("/context/assist", { intent })] as const;

export function TriggerTest({ item, enabled }: { item: KnowledgeItem; enabled: boolean }) {
  const t = useT();
  const [examples, setExamples] = useState<Example[]>(() => sides.map((side) => ({ id: side, side, text: "" })));
  const run = useMutation({
    mutationFn: async (intents: string[]) => ({
      revision: item.revision,
      answers: new Map(await Promise.all(intents.map(consult))),
    }),
    gcTime: 0,
  });
  const answers = run.data?.revision === item.revision ? run.data.answers : undefined;
  const intents = [...new Set(examples.map(({ text }) => text.trim()).filter(Boolean))];
  const verdicts = examples.flatMap(({ side, text }): ReturnType<typeof triggerVerdict>[] => {
    const answer = answers?.get(text.trim());
    return answer ? [triggerVerdict(answer, item.id, side === "should")] : [];
  });
  const passed = verdicts.filter(passes).length;

  if (!enabled) return <p className="text-[13px] text-muted-foreground">{t("knowledge.testDisabled")}</p>;
  return (
    <form
      className="grid min-w-0 gap-4 text-[13px]"
      onSubmit={(event) => {
        event.preventDefault();
        if (intents.length && !run.isPending) run.mutate(intents);
      }}
    >
      <p className="text-muted-foreground">{t("knowledge.testHint")}</p>
      <div className="grid min-w-0 gap-4 sm:grid-cols-2">
        {sides.map((side) => {
          const rows = examples.filter((example) => example.side === side);
          return (
            <fieldset key={side} className="grid min-w-0 content-start gap-2">
              <legend className="mb-2 text-xs font-medium text-muted-foreground">{t(`knowledge.${side}`)}</legend>
              <ul className="grid min-w-0 gap-2">
                <AnimatePresence initial={false}>
                  {rows.map((example) => (
                    <m.li
                      key={example.id}
                      layout="position"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={UI_SPRING}
                      className="grid min-w-0 gap-1.5"
                    >
                      <div className="flex min-w-0 items-center gap-1">
                        <Input
                          aria-label={t(`knowledge.${side}`)}
                          placeholder={t(`knowledge.${side}Example`)}
                          value={example.text}
                          maxLength={1000}
                          autoFocus={example.id !== side}
                          className="min-w-0 flex-1 max-sm:min-h-11"
                          onChange={(event) =>
                            setExamples(
                              examples.map((entry) =>
                                entry.id === example.id ? { ...entry, text: event.target.value } : entry,
                              ),
                            )
                          }
                        />
                        {rows.length > 1 && (
                          <IconAction
                            type="button"
                            icon={Cancel01Icon}
                            label={t("knowledge.removeExample")}
                            className="max-sm:size-11"
                            onClick={() => setExamples(examples.filter(({ id }) => id !== example.id))}
                          />
                        )}
                      </div>
                      <Verdict answer={answers?.get(example.text.trim())} item={item} expected={side === "should"} />
                    </m.li>
                  ))}
                </AnimatePresence>
              </ul>
              {rows.length < limit && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="justify-self-start max-sm:min-h-11"
                  onClick={() => setExamples([...examples, { id: crypto.randomUUID(), side, text: "" }])}
                >
                  <HugeiconsIcon icon={Add01Icon} strokeWidth={1.8} aria-hidden />
                  {t("knowledge.addExample")}
                </Button>
              )}
            </fieldset>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" className="max-sm:min-h-11" disabled={!intents.length} loading={run.isPending}>
          {t("knowledge.runTest")}
        </Button>
        <div role="status" className="min-w-0 flex-1">
          {verdicts.length > 0 && <p>{t("knowledge.testSummary", { passed, total: verdicts.length })}</p>}
          {passed < verdicts.length && <p className="text-xs text-muted-foreground">{t("knowledge.testFix")}</p>}
        </div>
      </div>
      {run.error && (
        <p role="alert" className="text-destructive">
          {translateError(run.error)}
        </p>
      )}
    </form>
  );
}

function Verdict({ answer, item, expected }: { answer?: AssistResponse; item: KnowledgeItem; expected: boolean }) {
  const t = useT();
  if (!answer) return null;
  const verdict = triggerVerdict(answer, item.id, expected);
  const passed = passes(verdict);
  const others = passed || !expected ? [] : answer.items.filter((hit) => hit.id !== item.id);
  return (
    <div className="grid min-w-0 gap-1 text-xs">
      <p className={cn("flex items-start gap-1.5", passed ? "text-success" : "text-warning")}>
        <HugeiconsIcon
          icon={passed ? CheckmarkCircle02Icon : AlertCircleIcon}
          size={14}
          strokeWidth={1.8}
          aria-hidden
          className="mt-px shrink-0"
        />
        {t(`knowledge.${verdict}`)}
      </p>
      {verdict === "missed" && !others.length && <p className="text-muted-foreground">{t("knowledge.nothingCame")}</p>}
      {others.length > 0 && (
        <div className="grid min-w-0 gap-0.5 text-muted-foreground">
          <p>{t("knowledge.cameInstead")}</p>
          {others.map((hit) => (
            <SourceLink key={hit.id} {...hit} />
          ))}
        </div>
      )}
    </div>
  );
}
