import { CheckmarkSquare02Icon } from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { usePagePermission } from "@/components/layout/mobile-create-button";
import { HideNamesToggle } from "@/components/ui/action/hide-names-toggle";
import { IconAction } from "@/components/ui/action/icon-action";
import { SearchField } from "@/components/ui/form/search-field";
import { useT } from "@/lib/i18n";
import { type RawSearch, searchEnum, searchString, searchValidator } from "@/lib/search-params";
import { type ActiveFilter, ActiveFilters } from "@/modules/activity/components/active-filters";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { ContextHeader } from "@/modules/memory/components/context-header";
import { useFolderFilter } from "@/modules/memory/hooks/use-folder-filter";
import { findFolder } from "@/modules/memory/utils/memory-folders";
import { skillsQuery } from "@/modules/skills/api/skills.api";
import { AddSkillDialog } from "@/modules/skills/components/add-skill-dialog";
import { SkillFilterPopover } from "@/modules/skills/components/skill-filter-popover";
import { SkillList } from "@/modules/skills/components/skill-list";
import { SkillsPageSkeleton } from "@/modules/skills/components/skills-page-skeleton";
import { SkillsTotal } from "@/modules/skills/components/skills-total";
import { VISIBILITY_VALUES } from "@/modules/teams/constants/teams.constants";

const validateSearch = searchValidator((search: RawSearch) => ({
  query: searchString(search.query),
  visibility: searchEnum(VISIBILITY_VALUES, search.visibility),
  folder: searchString(search.folder),
}));

export const Route = createFileRoute("/_app/skills/")({
  validateSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps: { query = "", visibility, folder } }) => {
    void context.queryClient.prefetchQuery(memoryFoldersQuery);
    void context.queryClient.prefetchInfiniteQuery(skillsQuery(query, visibility, folder));
  },
  pendingComponent: SkillsPageSkeleton,
  component: SkillsPage,
});

function SkillsPage() {
  const t = useT();
  const { query = "", visibility, folder } = Route.useSearch();
  const { data: folders = [] } = useQuery(memoryFoldersQuery);
  const createFolderId = findFolder(folders, folder)?.id ?? null;
  const [selecting, setSelecting] = useState(false);
  const navigate = useNavigate({ from: Route.fullPath });
  const canWrite = usePagePermission("skills.write");
  const refine = (fields: ReturnType<typeof validateSearch>) =>
    void navigate({ search: (prev) => ({ ...prev, ...fields }), replace: true });
  const clearFilters = () => refine({ visibility: undefined, folder: undefined });
  const folderFilter = useFolderFilter(folders, folder, () => refine({ folder: undefined }));
  const filters: ActiveFilter[] = [
    ...(visibility
      ? [
          {
            id: "visibility",
            label: t("teams.visibility.label"),
            value: t(`teams.visibility.${visibility}`),
            onRemove: () => refine({ visibility: undefined }),
          },
        ]
      : []),
    ...folderFilter,
  ];

  return (
    <section className="flex flex-col gap-3 lg:gap-5">
      <ContextHeader
        title={t("skills.page.title")}
        count={<SkillsTotal query={query} visibility={visibility} folder={folder} />}
      >
        <HideNamesToggle />
        {canWrite && <AddSkillDialog key={createFolderId ?? "unfiled"} fromList defaultFolderId={createFolderId} />}
      </ContextHeader>
      <div>
        <div data-mobile-filters className="flex items-center gap-2">
          <SearchField
            value={query}
            placeholder={t("skills.page.search")}
            clearLabel={t("memory.page.clearSearch")}
            onSearch={(value) => refine({ query: value || undefined })}
            className="min-w-0 flex-1"
          />
          {canWrite && (
            <IconAction
              icon={CheckmarkSquare02Icon}
              label={t("teams.bulk.select")}
              size="icon"
              className="max-sm:size-11"
              aria-pressed={selecting}
              onClick={() => setSelecting(!selecting)}
            />
          )}
          <SkillFilterPopover folders={folders} visibility={visibility} folder={folder} onChange={refine} />
        </div>
        <ActiveFilters filters={filters} onClear={clearFilters} />
      </div>
      <SkillList
        query={query}
        visibility={visibility}
        folder={folder}
        selecting={canWrite && selecting}
        onStopSelecting={() => setSelecting(false)}
        onClearFilters={clearFilters}
      />
    </section>
  );
}
