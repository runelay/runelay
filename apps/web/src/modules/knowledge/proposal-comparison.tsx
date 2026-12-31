import type { KnowledgeProposal } from "@runelay/shared";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ChangedText } from "./changed-text";
import { type DiffBlock, proposalDiff } from "./proposal-diff";

function Context({ lines }: { lines: string[] }) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="px-3 py-1 pl-8 text-muted-foreground">
      {lines.length <= 8 ? (
        lines.join("\n")
      ) : (
        <>
          {lines.slice(0, 2).join("\n")}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="my-0.5 flex h-7 w-full text-xs"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {t(expanded ? "knowledge.hideContext" : "knowledge.showContext", { count: lines.length - 4 })}
          </Button>
          {expanded && <div>{lines.slice(2, -2).join("\n")}</div>}
          {lines.slice(-2).join("\n")}
        </>
      )}
    </div>
  );
}

function Changes({ block }: { block: DiffBlock }) {
  const t = useT();
  const removed = block.kind === "removed";
  const sign = removed ? "−" : "+";
  const rows = block.lines.map((line, index) => ({ line, peer: block.paired?.[index], number: block.start + index }));
  return (
    <div className={cn("py-1 pr-3", removed ? "bg-destructive/10" : "bg-success/10")}>
      <span className="sr-only">{t(removed ? "knowledge.removedLines" : "knowledge.addedLines")}</span>
      {block.lines.length > 120 ? (
        <div className="pl-3">{block.lines.map((line) => `${sign}  ${line}`).join("\n")}</div>
      ) : (
        rows.map(({ line, peer, number }) => (
          <div key={number} className="grid grid-cols-[2rem_minmax(0,1fr)]">
            <span
              aria-hidden
              className={cn(
                "text-center font-mono font-bold select-none",
                removed ? "text-destructive" : "text-success",
              )}
            >
              {sign}
            </span>
            <ChangedText line={line} peer={peer} removed={removed} />
          </div>
        ))
      )}
    </div>
  );
}

export function UnifiedDiff({ before, after }: { before: string | null; after: string | null }) {
  const blocks = useMemo(() => proposalDiff(before, after), [before, after]);
  return (
    <div className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">
      {blocks.map((block) =>
        block.kind === "same" ? (
          <Context key={`same-${block.start}`} lines={block.lines} />
        ) : (
          <Changes key={`${block.kind}-${block.start}`} block={block} />
        ),
      )}
    </div>
  );
}

export function ProposalComparison({ row }: { row: KnowledgeProposal }) {
  const t = useT();
  const before = row.before;
  if (before?.redacted)
    return (
      <div className="grid gap-2">
        <p className="rounded-md bg-warning/10 px-3 py-2 text-xs">{t("knowledge.redacted")}</p>
        <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{row.body}</p>
      </div>
    );
  const renamed = before && before.name !== row.title;
  return (
    <div className="min-w-0 overflow-hidden rounded-lg bg-muted/50 text-[13px] leading-5">
      {renamed && (
        <>
          <h3 className="px-3 py-1 text-xs font-medium text-muted-foreground">{t("knowledge.name")}</h3>
          <UnifiedDiff before={before.name} after={row.title} />
          <h3 className="px-3 py-1 text-xs font-medium text-muted-foreground">{t("knowledge.body")}</h3>
        </>
      )}
      <UnifiedDiff before={before?.body ?? null} after={row.body} />
    </div>
  );
}
