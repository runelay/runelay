import { Wrench01Icon } from "@hugeicons/core-free-icons";
import type { ContextMatchGroup, Page } from "@runelay/shared";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { m } from "motion/react";
import { useState } from "react";
import { PanelSkillsIcon } from "@/components/layout/panel-icons";
import { RailBookIcon } from "@/components/layout/rail-icons";
import { Button } from "@/components/ui/action/button";
import { Skeleton } from "@/components/ui/display/skeleton";
import { Select } from "@/components/ui/form/select";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { commandSearchQuery, moreMatchesQuery, type SearchOrder } from "../api/search.api";
import { CommandGroup } from "./command-group";
import { CommandResultLink } from "./command-result-link";
import { ContextResult } from "./context-result";
import { SearchPageEnd } from "./search-page-end";

const PLACEHOLDERS = [0, 1, 2];

interface CommandResultsProps {
  term: string;
  onNavigate: () => void;
}

export function CommandResults({ term, onNavigate }: CommandResultsProps) {
  const t = useT();
  const [sort, setSort] = useState<SearchOrder>("rank");
  const commands = useQuery({ ...commandSearchQuery(term, sort), placeholderData: keepPreviousData });
  const memories = commands.data?.memories;
  const skills = commands.data?.skills;
  const memoryCursor = memories && !Array.isArray(memories) ? memories.nextCursor : null;
  const skillCursor = skills && !Array.isArray(skills) ? skills.nextCursor : null;
  const moreMemories = useInfiniteQuery(moreMatchesQuery(term, "memory", sort, memoryCursor));
  const moreSkills = useInfiniteQuery(moreMatchesQuery(term, "skill", sort, skillCursor));

  if (!term) {
    return <p className="px-2.5 py-8 text-center text-[13px] text-muted-foreground">{t("search.hint")}</p>;
  }

  if (commands.isPending) {
    return (
      <div className="flex flex-col gap-2 p-2.5">
        {PLACEHOLDERS.map((item) => (
          <Skeleton key={item} className="h-9" />
        ))}
      </div>
    );
  }

  const groups = [
    {
      kind: "memory",
      label: t("search.groups.memories"),
      cursor: memoryCursor,
      first: memories,
      query: moreMemories,
    },
    { kind: "skill", label: t("search.groups.skills"), cursor: skillCursor, first: skills, query: moreSkills },
  ] as const;
  const total = groups.reduce((sum, { first }) => sum + (Array.isArray(first) ? first.length : (first?.total ?? 0)), 0);
  const toolHits = commands.data?.tools ?? [];
  const stale = commands.isPlaceholderData;
  const paginate = !stale && !commands.isError && commands.fetchStatus === "idle";
  const renderGroup = ({ kind, label }: (typeof groups)[number], page: Page<ContextMatchGroup>, round: number) => (
    <CommandGroup key={`${kind}-${round}`} label={`${label} · ${page.total}`}>
      {page.items.map((hit) => (
        <ContextResult key={hit.slug} kind={kind} term={term} hit={hit} paginate={paginate} onNavigate={onNavigate} />
      ))}
    </CommandGroup>
  );
  const rounds = Math.max(...groups.map(({ query }) => query.data?.pages.length ?? 0));

  return (
    <m.div
      key={`${sort}:${term}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
      aria-busy={stale}
      inert={stale}
      className={cn("flex flex-col gap-1 transition-opacity duration-200", stale && "opacity-60")}
    >
      {commands.isError && (
        <div role="alert" className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs text-muted-foreground">
          {t("search.error")}
          <Button variant="ghost" size="sm" onClick={() => void commands.refetch()}>
            {t("search.retry")}
          </Button>
        </div>
      )}
      {!commands.isError && !total && !toolHits.length && (
        <p className="px-2.5 py-8 text-center text-[13px] text-muted-foreground">{t("search.empty", { term })}</p>
      )}
      {total > 0 && !Array.isArray(memories) && (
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
      {groups.map((group) => {
        const { kind, label, first } = group;
        if (!first) return null;
        if (Array.isArray(first)) {
          if (!first.length) return null;
          return (
            <CommandGroup key={kind} label={label}>
              {first.map((hit) => (
                <CommandResultLink
                  key={hit.slug}
                  icon={kind === "memory" ? RailBookIcon : PanelSkillsIcon}
                  title={hit.name}
                  description={hit.snippet || hit.description}
                  link={{ to: kind === "memory" ? "/memory/$slug" : "/skills/$slug", params: { slug: hit.slug } }}
                  onNavigate={onNavigate}
                />
              ))}
            </CommandGroup>
          );
        }
        return first.total ? renderGroup(group, first, 0) : null;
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
      {Array.from({ length: rounds }, (_, round) =>
        groups.map((group) => {
          const page = group.query.data?.pages[round];
          return page?.items.length ? renderGroup(group, page, round + 1) : null;
        }),
      )}
      {paginate && <SearchPageEnd sources={[...groups]} />}
    </m.div>
  );
}
