import { Calendar03Icon, Layers01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { ACTIVITY_USAGE_SORTS, type ActivityUsageSort } from "@runelay/shared";
import { SearchField } from "@/components/ui/form/search-field";
import { Select } from "@/components/ui/form/select";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { ActivityUsageFilter, MemoryUsageFilter, UsageSearch } from "@/modules/activity/api/activity-usage.api";
import { FILTER_SEARCH, FILTER_SELECT } from "@/modules/activity/constants/filter-surface.constants";
import {
  CLEARED_MEMORY_FILTERS,
  MEMORY_USAGE_RANGES,
  USAGE_RANGES,
  USAGE_VIEWS,
} from "@/modules/activity/constants/usage.constants";
import { EventSelect } from "@/modules/knowledge/event-select";
import { MemberFilter } from "./member-filter";

interface UsageFiltersProps {
  filter: ActivityUsageFilter | MemoryUsageFilter;
  canSeeMembers: boolean;
  onChange: (next: UsageSearch) => void;
}

export function UsageFilters({ filter, canSeeMembers, onChange }: UsageFiltersProps) {
  const t = useT();
  const memory = filter.groupBy === "memory" ? filter : undefined;
  const groups = USAGE_VIEWS.filter((view) => view !== "member" || canSeeMembers);
  const ranges = memory ? MEMORY_USAGE_RANGES : USAGE_RANGES;

  return (
    <div className="flex flex-col gap-2 @2xl:flex-row @2xl:items-center">
      <div className="flex min-w-0 flex-wrap items-center gap-2 @2xl:flex-nowrap">
        <Select<(typeof USAGE_VIEWS)[number]>
          label={t("activity.usage.groupBy")}
          value={filter.groupBy}
          onChange={(groupBy) => onChange({ groupBy, query: undefined, ...CLEARED_MEMORY_FILTERS })}
          options={groups.map((value) => ({ value, label: t(`activity.usage.groups.${value}`) }))}
          leading={
            <HugeiconsIcon icon={Layers01Icon} size={16} strokeWidth={1.6} className="shrink-0 text-muted-foreground" />
          }
          className={cn("shrink-0", FILTER_SELECT)}
          menuClassName="w-44"
        />
        {canSeeMembers && <MemberFilter value={filter.memberId} onChange={(memberId) => onChange({ memberId })} />}
        <Select<string>
          label={t("activity.usage.period")}
          value={String(filter.days)}
          onChange={(value) => onChange({ days: ranges.find((days) => String(days) === value) })}
          options={ranges.map((days) => ({
            value: String(days),
            label: t("activity.usage.days", { count: days }),
          }))}
          leading={
            <HugeiconsIcon
              icon={Calendar03Icon}
              size={16}
              strokeWidth={1.6}
              className="shrink-0 text-muted-foreground"
            />
          }
          className={cn("shrink-0", FILTER_SELECT)}
          menuClassName="w-40"
        />
        {memory && (
          <EventSelect
            value={memory.event}
            onChange={(event) => onChange({ event })}
            className={cn("shrink-0", FILTER_SELECT)}
          />
        )}
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-2 @2xl:justify-end">
        <SearchField
          key={filter.groupBy}
          value={filter.query ?? ""}
          placeholder={t(`activity.usage.search.${filter.groupBy}`)}
          maxLength={memory && 200}
          onSearch={(query) => onChange({ query: query || undefined })}
          className={cn("min-w-0 flex-1 @2xl:max-w-60", FILTER_SEARCH)}
        />
        {filter.groupBy !== "memory" && (
          <Select<ActivityUsageSort>
            label={t("activity.usage.sort")}
            value={filter.sort}
            onChange={(sort) => onChange({ sort })}
            options={ACTIVITY_USAGE_SORTS.map((value) => ({ value, label: t(`activity.usage.sorts.${value}`) }))}
            align="end"
            className={cn(FILTER_SELECT, "w-36 shrink-0 @2xl:hidden")}
          />
        )}
      </div>
    </div>
  );
}
