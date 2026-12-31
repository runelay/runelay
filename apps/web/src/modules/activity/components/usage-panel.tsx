import { memoryUsageFilterOf, usageFilterOf, type UsageSearch } from "@/modules/activity/api/activity-usage.api";
import { memoryUsageAccessOf, usageAccessOf } from "@/modules/activity/utils/activity-access";
import { MemoryUsage } from "@/modules/knowledge/memory-usage";
import { usePermissions } from "@/modules/teams/hooks/use-can";
import { ScopeNote } from "./scope-note";
import { UsageFilters } from "./usage-filters";
import { UsageList } from "./usage-list";

interface UsagePanelProps {
  search: UsageSearch;
  onChange: (next: UsageSearch) => void;
}

export function UsagePanel({ search, onChange }: UsagePanelProps) {
  const permissions = usePermissions();

  if (search.groupBy === "memory") {
    const { canSeeMembers, allowed } = memoryUsageAccessOf(memoryUsageFilterOf(search), permissions);
    return (
      <div className="flex flex-col gap-5">
        <UsageFilters filter={allowed} canSeeMembers={canSeeMembers} onChange={onChange} />
        <MemoryUsage filter={allowed} onChange={onChange} />
      </div>
    );
  }

  const { canSeeMembers, allowed } = usageAccessOf(usageFilterOf(search), permissions);

  return (
    <div className="flex flex-col gap-5">
      <ScopeNote area="usage" canSeeMembers={canSeeMembers} />
      <UsageFilters filter={allowed} canSeeMembers={canSeeMembers} onChange={onChange} />
      <UsageList
        key={allowed.groupBy}
        filter={allowed}
        canSeeMembers={canSeeMembers}
        onSort={(sort) => onChange({ sort })}
      />
    </div>
  );
}
