import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ContextMatchGroup } from "@runelay/shared";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, m } from "motion/react";
import { useId, useState } from "react";
import { PanelSkillsIcon } from "@/components/layout/panel-icons";
import { RailBookIcon } from "@/components/layout/rail-icons";
import { Button } from "@/components/ui/action/button";
import { UI_SPRING } from "@/components/ui/display/spring";
import { maskName, useNamesHidden } from "@/lib/hidden-names";
import { useT } from "@/lib/i18n";
import { excerptsQuery, type SearchKind } from "../api/search.api";
import { MatchText } from "./match-text";

interface ContextResultProps {
  term: string;
  kind: SearchKind;
  hit: ContextMatchGroup;
  onNavigate: () => void;
}

export function ContextResult({ term, kind, hit, onNavigate }: ContextResultProps) {
  const t = useT();
  const [expanded, setExpanded] = useState(true);
  const id = useId();
  const hidden = useNamesHidden();
  const extra = useInfiniteQuery(excerptsQuery(term, kind, hit));
  const link = {
    to: kind === "memory" ? ("/memory/$slug" as const) : ("/skills/$slug" as const),
    params: { slug: hit.slug },
    onClick: onNavigate,
  };
  const name = hit.name.replaceAll("\u001f", "");
  const title = hidden ? maskName(name) : name;
  const canExpand = !hidden && hit.excerpts.length > 0;
  const pages = extra.data?.pages;
  const excerpts = [...hit.excerpts, ...(pages?.flatMap((page) => page?.excerpts ?? []) ?? [])];
  const count = hit.count;
  const more = pages ? extra.hasNextPage : hit.nextOffset !== null;
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1 rounded-lg pr-2.5 transition-colors hover:bg-muted/60 focus-within:bg-muted/60">
        {canExpand ? (
          <button
            type="button"
            aria-label={t(expanded ? "search.collapse" : "search.expand", { name: title })}
            aria-expanded={expanded}
            aria-controls={expanded ? id : undefined}
            onClick={() => setExpanded(!expanded)}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <m.span animate={{ rotate: expanded ? 90 : 0 }} initial={false} transition={UI_SPRING}>
              <HugeiconsIcon icon={ArrowRight01Icon} size={15} strokeWidth={2} />
            </m.span>
          </button>
        ) : (
          <span className="w-9 shrink-0" />
        )}
        <Link
          {...link}
          className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-md text-[13px] font-medium focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <HugeiconsIcon
            icon={kind === "memory" ? RailBookIcon : PanelSkillsIcon}
            size={15}
            className="shrink-0 text-muted-foreground"
          />
          <span className="min-w-0 flex-1 truncate">{hidden ? title : <MatchText text={hit.name} />}</span>
          {!hidden && (
            <span className="text-xs font-normal text-muted-foreground tabular-nums">
              <span aria-hidden="true">{count}</span>
              <span className="sr-only">{t.plural("search.passages", count)}</span>
            </span>
          )}
        </Link>
      </div>
      <AnimatePresence initial={false}>
        {canExpand && expanded && (
          <m.div
            id={id}
            key="excerpts"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={UI_SPRING}
            className="overflow-hidden"
          >
            <div className="mr-1 mb-1.5 ml-9 flex flex-col gap-px overflow-hidden rounded-lg bg-muted/50">
              {excerpts.map((excerpt) => (
                <Link
                  {...link}
                  key={excerpt.position}
                  className="block bg-background/60 px-3 py-2 text-[13px] leading-5 text-pretty whitespace-pre-wrap [overflow-wrap:anywhere] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:text-foreground focus-visible:outline-none"
                >
                  <MatchText text={excerpt.text} />
                </Link>
              ))}
              {more && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={extra.isFetching}
                  className="justify-start px-3 text-xs text-muted-foreground"
                  onClick={() => void extra.fetchNextPage()}
                >
                  {extra.isError ? t("search.retry") : t("search.moreExcerpts")}
                </Button>
              )}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
