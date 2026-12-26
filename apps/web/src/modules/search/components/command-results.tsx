import { Wrench01Icon } from "@hugeicons/core-free-icons";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { m } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Skeleton } from "@/components/ui/display/skeleton";
import { Select } from "@/components/ui/form/select";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { contextSearchQuery, type SearchOrder, toolSearchQuery } from "../api/search.api";
import { CommandGroup } from "./command-group";
import { CommandResultLink } from "./command-result-link";
import { ContextResult } from "./context-result";

const PLACEHOLDERS = [0, 1, 2];

interface CommandResultsProps {
  term: string;
  onNavigate: () => void;
}

export function CommandResults({ term, onNavigate }: CommandResultsProps) {
  const t = useT();
  const [sort, setSort] = useState<SearchOrder>("rank");
  const memoryHits = useInfiniteQuery({
    ...contextSearchQuery(term, "memory", sort),
    placeholderData: keepPreviousData,
  });
  const skillHits = useInfiniteQuery({ ...contextSearchQuery(term, "skill", sort), placeholderData: keepPreviousData });
  const tools = useQuery({ ...toolSearchQuery(term), placeholderData: keepPreviousData });

  if (!term) {
    return <p className="px-2.5 py-8 text-center text-[13px] text-muted-foreground">{t("search.hint")}</p>;
  }

  if (memoryHits.isPending || skillHits.isPending || tools.isPending) {
    return (
      <div className="flex flex-col gap-2 p-2.5">
        {PLACEHOLDERS.map((item) => (
          <Skeleton key={item} className="h-9" />
        ))}
      </div>
    );
  }

  const groups = [
    { kind: "memory", label: t("search.groups.memories"), more: t("search.moreMemories"), results: memoryHits },
    { kind: "skill", label: t("search.groups.skills"), more: t("search.moreSkills"), results: skillHits },
  ] as const;
  const total = groups.reduce((sum, { results }) => sum + (results.data?.pages[0]?.total ?? 0), 0);
  const toolHits = tools.data ?? [];
  const failed = memoryHits.isError || skillHits.isError || tools.isError;
  const stale = memoryHits.isPlaceholderData || skillHits.isPlaceholderData || tools.isPlaceholderData;

  return (
    <m.div
      key={term}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
      aria-busy={stale}
      inert={stale}
      className={cn("flex flex-col gap-1 transition-opacity duration-200", stale && "opacity-60")}
    >
      {failed && (
        <div role="alert" className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs text-muted-foreground">
          {t("search.error")}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              for (const result of [memoryHits, skillHits, tools]) if (result.isError) void result.refetch();
            }}
          >
            {t("search.retry")}
          </Button>
        </div>
      )}
      {!failed && !total && !toolHits.length && (
        <p className="px-2.5 py-8 text-center text-[13px] text-muted-foreground">{t("search.empty", { term })}</p>
      )}
      {total > 0 && (
        <div className="flex min-h-9 items-center justify-between gap-2 px-2.5 text-xs text-muted-foreground">
          <span role="status" className="shrink-0 tabular-nums">
            {t.plural("search.results", total)}
          </span>
          <Select<SearchOrder>
            label={t("search.sort")}
            value={sort}
            onChange={setSort}
            variant="bare"
            align="end"
            options={[
              { value: "rank", label: t("search.rank") },
              { value: "asc", label: t("search.asc") },
              { value: "desc", label: t("search.desc") },
            ]}
          />
        </div>
      )}
      {groups.map(({ kind, label, more, results }) => {
        const pages = results.data?.pages;
        const count = pages?.[0]?.total;
        if (!count || !pages) return null;
        return (
          <CommandGroup key={kind} label={`${label} · ${count}`}>
            {pages
              .flatMap((page) => page.items)
              .map((hit) => (
                <ContextResult key={hit.slug} kind={kind} term={term} hit={hit} onNavigate={onNavigate} />
              ))}
            {results.hasNextPage && (
              <Button
                variant="ghost"
                size="sm"
                className="self-start text-muted-foreground"
                disabled={results.isFetching || stale}
                onClick={() => void results.fetchNextPage()}
              >
                {more}
              </Button>
            )}
          </CommandGroup>
        );
      })}
      {toolHits.length > 0 && (
        <CommandGroup label={t("search.groups.tools")}>
          {toolHits.map((tool) => (
            <CommandResultLink
              key={tool.name}
              icon={Wrench01Icon}
              title={tool.name}
              description={tool.description}
              link={{ to: "/connectors/$name", params: { name: tool.name.split(".")[0] ?? tool.name } }}
              onNavigate={onNavigate}
            />
          ))}
        </CommandGroup>
      )}
    </m.div>
  );
}
