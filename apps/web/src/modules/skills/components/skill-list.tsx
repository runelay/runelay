import type { Visibility } from "@runelay/shared";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PanelSkillsIcon } from "@/components/layout/panel-icons";
import { Button } from "@/components/ui/action/button";
import { EmptyState } from "@/components/ui/display/empty-state";
import { FadeIn } from "@/components/ui/display/fade-in";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { KnowledgePageEnd } from "@/modules/knowledge/knowledge-pages";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { ContextItems } from "@/modules/memory/components/context-items";
import { ContextLoadError } from "@/modules/memory/components/context-load-error";
import { ContextRowsSkeleton } from "@/modules/memory/components/context-rows-skeleton";
import { findFolder } from "@/modules/memory/utils/memory-folders";
import { skillsQuery } from "@/modules/skills/api/skills.api";
import { SkillBulkBar } from "./skill-bulk-bar";
import { SkillRow } from "./skill-row";

interface SkillListProps {
  query: string;
  visibility?: Visibility;
  folder?: string;
  selecting?: boolean;
  onStopSelecting: () => void;
  onClearFilters: () => void;
}

export function SkillList({
  query: words,
  visibility,
  folder,
  selecting = false,
  onStopSelecting,
  onClearFilters,
}: SkillListProps) {
  const t = useT();
  const { data: folders = [] } = useQuery(memoryFoldersQuery);
  const scope = selecting ? JSON.stringify([words, visibility, folder]) : null;
  const [selectedScope, setSelectedScope] = useState(scope);
  const [selected, setSelected] = useState<string[]>([]);
  if (selectedScope !== scope) {
    setSelectedScope(scope);
    setSelected([]);
  }
  const query = useInfiniteQuery({ ...skillsQuery(words, visibility, folder), placeholderData: keepPreviousData });

  if (query.isPending) return <ContextRowsSkeleton toggles />;
  if (!query.data)
    return (
      <ContextLoadError title={t("skills.page.loadFailed")} error={query.error} onRetry={() => void query.refetch()} />
    );

  const { data } = query;
  const skills = data.pages.flatMap((page) => page.items);
  const filtered = Boolean(visibility || folder);
  const chosen = selected.filter((slug) => skills.some((skill) => skill.slug === slug));

  const select = (slugs: string[]) => {
    if (!query.isPlaceholderData) setSelected(slugs);
  };

  if (skills.length === 0) {
    const reason = words ? "emptyQuery" : filtered ? "emptyFilter" : "empty";
    return (
      <EmptyState
        icon={PanelSkillsIcon}
        title={t(`skills.list.${reason}Title`, { query: words })}
        description={t(`skills.list.${reason}Description`)}
        action={
          filtered && (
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
        "-mx-3 flex min-w-0 flex-col transition-opacity duration-200 [--list-top:0px] max-lg:[--list-top:var(--mobile-top)]",
        query.isPlaceholderData && "opacity-60",
      )}
    >
      {selecting && (
        <SkillBulkBar
          all={skills.map(({ slug }) => slug)}
          chosen={chosen}
          folders={folders}
          onChange={select}
          onDone={onStopSelecting}
        />
      )}
      <ContextItems items={skills}>
        {(skill) => (
          <SkillRow
            skill={skill}
            folder={findFolder(folders, skill.folderId)}
            selected={selecting && chosen.includes(skill.slug)}
            onSelectedChange={
              selecting
                ? (next) => select(next ? [...chosen, skill.slug] : chosen.filter((slug) => slug !== skill.slug))
                : undefined
            }
          />
        )}
      </ContextItems>
      <KnowledgePageEnd key={data.pages.length} query={query} />
    </FadeIn>
  );
}
