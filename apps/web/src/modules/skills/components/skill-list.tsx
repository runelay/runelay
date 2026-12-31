import type { Visibility } from "@runelay/shared";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { PanelSkillsIcon } from "@/components/layout/panel-icons";
import { Button } from "@/components/ui/action/button";
import { EmptyState } from "@/components/ui/display/empty-state";
import { FadeIn } from "@/components/ui/display/fade-in";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { KnowledgePageEnd } from "@/modules/knowledge/knowledge-pages";
import { ContextItems } from "@/modules/memory/components/context-items";
import { ContextLoadError } from "@/modules/memory/components/context-load-error";
import { ContextRowsSkeleton } from "@/modules/memory/components/context-rows-skeleton";
import { skillsQuery } from "@/modules/skills/api/skills.api";
import { SkillRow } from "./skill-row";

interface SkillListProps {
  query: string;
  visibility?: Visibility;
  onClearFilters: () => void;
}

export function SkillList({ query: words, visibility, onClearFilters }: SkillListProps) {
  const t = useT();
  const query = useInfiniteQuery({ ...skillsQuery(words, visibility), placeholderData: keepPreviousData });

  if (query.isPending) return <ContextRowsSkeleton toggles />;
  if (!query.data)
    return (
      <ContextLoadError title={t("skills.page.loadFailed")} error={query.error} onRetry={() => void query.refetch()} />
    );

  const { data } = query;
  const skills = data.pages.flatMap((page) => page.items);

  if (skills.length === 0) {
    const reason = words ? "emptyQuery" : visibility ? "emptyFilter" : "empty";
    return (
      <EmptyState
        icon={PanelSkillsIcon}
        title={t(`skills.list.${reason}Title`, { query: words })}
        description={t(`skills.list.${reason}Description`)}
        action={
          visibility && (
            <Button size="sm" variant="glass" className="pointer-coarse:h-11" onClick={onClearFilters}>
              {t("activity.filters.clear")}
            </Button>
          )
        }
      />
    );
  }

  return (
    <FadeIn
      className={cn(
        "-mx-3 flex min-w-0 flex-col transition-opacity duration-200",
        query.isPlaceholderData && "opacity-60",
      )}
    >
      <ContextItems items={skills}>{(skill) => <SkillRow skill={skill} />}</ContextItems>
      <KnowledgePageEnd key={data.pages.length} query={query} />
    </FadeIn>
  );
}
