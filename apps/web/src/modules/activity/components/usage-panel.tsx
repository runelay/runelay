import type { ActivityUsageFilter } from "@/modules/activity/api/activity-usage.api";
import { usageAccessOf } from "@/modules/activity/utils/activity-access";
import { usePermissions } from "@/modules/teams/hooks/use-can";
import { ScopeNote } from "./scope-note";
import { UsageFilters } from "./usage-filters";
import { UsageList } from "./usage-list";

interface UsagePanelProps {
  filter: ActivityUsageFilter;
  onChange: (next: Partial<ActivityUsageFilter>) => void;
}

export function UsagePanel({ filter, onChange }: UsagePanelProps) {
  const { canSeeMembers, allowed } = usageAccessOf(filter, usePermissions());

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
