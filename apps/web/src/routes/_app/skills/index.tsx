import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { usePagePermission } from "@/components/layout/mobile-create-button";
import { HideNamesToggle } from "@/components/ui/action/hide-names-toggle";
import { SearchField } from "@/components/ui/form/search-field";
import { useT } from "@/lib/i18n";
import { type RawSearch, searchEnum, searchString, searchValidator } from "@/lib/search-params";
import { type ActiveFilter, ActiveFilters } from "@/modules/activity/components/active-filters";
import { FilterPopover } from "@/modules/knowledge/filter-popover";
import { ContextHeader } from "@/modules/memory/components/context-header";
import { VisibilityField } from "@/modules/memory/components/visibility-field";
import { skillsQuery } from "@/modules/skills/api/skills.api";
import { AddSkillDialog } from "@/modules/skills/components/add-skill-dialog";
import { SkillList } from "@/modules/skills/components/skill-list";
import { SkillsPageSkeleton } from "@/modules/skills/components/skills-page-skeleton";
import { SkillsTotal } from "@/modules/skills/components/skills-total";
import { VISIBILITY_VALUES } from "@/modules/teams/constants/teams.constants";

const validateSearch = searchValidator((search: RawSearch) => ({
  query: searchString(search.query),
  visibility: searchEnum(VISIBILITY_VALUES, search.visibility),
}));

export const Route = createFileRoute("/_app/skills/")({
  validateSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps: { query = "", visibility } }) => {
    void context.queryClient.prefetchInfiniteQuery(skillsQuery(query, visibility));
  },
  pendingComponent: SkillsPageSkeleton,
  component: SkillsPage,
});

function SkillsPage() {
  const t = useT();
  const { query = "", visibility } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const canWrite = usePagePermission("skills.write");
  const refine = (fields: ReturnType<typeof validateSearch>) =>
    void navigate({ search: (prev) => ({ ...prev, ...fields }), replace: true });
  const clearFilters = () => refine({ visibility: undefined });
  const filters: ActiveFilter[] = visibility
    ? [
        {
          id: "visibility",
          label: t("teams.visibility.label"),
          value: t(`teams.visibility.${visibility}`),
          onRemove: () => refine({ visibility: undefined }),
        },
      ]
    : [];

  return (
    <section className="flex flex-col gap-3 lg:gap-5">
      <ContextHeader title={t("skills.page.title")} count={<SkillsTotal query={query} visibility={visibility} />}>
        <HideNamesToggle />
        {canWrite && <AddSkillDialog fromList />}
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
          <FilterPopover active={Boolean(visibility)} onClear={() => refine({ visibility: undefined })}>
            <VisibilityField value={visibility} onChange={(next) => refine({ visibility: next })} />
          </FilterPopover>
        </div>
        <ActiveFilters filters={filters} onClear={clearFilters} />
      </div>
      <SkillList query={query} visibility={visibility} onClearFilters={clearFilters} />
    </section>
  );
}
