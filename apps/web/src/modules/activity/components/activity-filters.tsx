import { useQuery } from "@tanstack/react-query";
import { SearchField } from "@/components/ui/form/search-field";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { ActivityCallsFilter } from "@/modules/activity/api/activity-calls.api";
import { FILTER_SEARCH } from "@/modules/activity/constants/filter-surface.constants";
import type { ActivityFiltersChange, ActivityKind } from "@/modules/activity/types/activity.types";
import { eventFilterOf } from "@/modules/activity/utils/event-filter";
import { apiKeysQuery } from "@/modules/api-keys/api/api-keys.api";
import { ActivityFilterPopover } from "./activity-filter-popover";
import { ActivityTotal } from "./activity-total";
import { AgentChip } from "./agent-chip";
import { FilterMenu, type FilterOption } from "./filter-menu";
import { KeyEventTotal } from "./key-event-total";
import { MemberFilter } from "./member-filter";

interface ActivityFiltersProps {
  filter: ActivityCallsFilter;
  kind: ActivityKind;
  canChooseKind: boolean;
  canSeeMembers: boolean;
  onChange: (next: ActivityFiltersChange) => void;
}

export function ActivityFilters({ filter, kind, canChooseKind, canSeeMembers, onChange }: ActivityFiltersProps) {
  const t = useT();
  const { data: keys = [] } = useQuery(apiKeysQuery);

  const agents: FilterOption[] = keys.map(({ id, name }) => ({
    value: id,
    label: name ?? t("apiKeys.unnamed"),
    leading: <AgentChip name={name ?? ""} seed={id} hideName />,
  }));
  if (filter.keyId && !keys.some(({ id }) => id === filter.keyId)) {
    agents.push({
      value: filter.keyId,
      label: t("activity.usage.removed.agent"),
      leading: <AgentChip name="" seed={filter.keyId} muted hideName />,
    });
  }

  return (
    <div className="flex flex-col gap-2 @2xl:flex-row @2xl:items-center">
      <div className="flex min-w-0 flex-wrap items-center gap-2 @2xl:flex-nowrap">
        <FilterMenu
          label={t("activity.filters.agent")}
          allLabel={t("activity.filters.allAgents")}
          value={filter.keyId}
          onChange={(keyId) => onChange({ keyId, kind: undefined })}
          options={agents}
        />
        {canSeeMembers && kind === "tools" && (
          <MemberFilter value={filter.memberId} onChange={(memberId) => onChange({ memberId })} />
        )}
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-2 @2xl:justify-end">
        {kind !== "tools" && filter.keyId ? (
          <KeyEventTotal keyId={filter.keyId} filter={eventFilterOf(kind, filter)} />
        ) : (
          <ActivityTotal filter={filter} />
        )}
        <SearchField
          value={filter.query ?? ""}
          placeholder={t(kind === "tools" ? "activity.filters.search" : "activity.key.search")}
          onSearch={(query) => onChange({ query: query || undefined })}
          className={cn("min-w-0 flex-1 @2xl:max-w-60", FILTER_SEARCH)}
        />
        <ActivityFilterPopover filter={filter} kind={kind} canChooseKind={canChooseKind} onChange={onChange} />
      </div>
    </div>
  );
}
