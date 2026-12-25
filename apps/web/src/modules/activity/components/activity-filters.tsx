import { useQuery } from "@tanstack/react-query";
import { SegmentedControl } from "@/components/ui/display/segmented-control";
import { SearchField } from "@/components/ui/form/search-field";
import { useT } from "@/lib/i18n";
import type { ActivityCallsFilter } from "@/modules/activity/api/activity-calls.api";
import { FILTER_SEARCH } from "@/modules/activity/constants/filter-surface.constants";
import { apiKeysQuery, type KeyActivityFilter } from "@/modules/api-keys/api/api-keys.api";
import { ConnectorIcon } from "@/modules/catalog/components/connector-icon";
import { sourcesQuery } from "@/modules/sources/api/sources.api";
import { ActivityTotal } from "./activity-total";
import { AgentChip } from "./agent-chip";
import { FilterMenu, type FilterOption } from "./filter-menu";
import { KeyEventTotal } from "./key-event-total";

export const EVENT_KINDS = ["http", "all"] as const;

export type EventKind = (typeof EVENT_KINDS)[number];

export type ActivityKind = "tools" | EventKind;

export const eventFilterOf = (kind: EventKind, { status, query }: ActivityCallsFilter): KeyActivityFilter => ({
  kind: kind === "http" ? kind : undefined,
  status,
  query,
});

type StatusValue = "all" | "ok" | "error";

interface ActivityFiltersProps {
  filter: ActivityCallsFilter;
  kind: ActivityKind;
  canChooseKind: boolean;
  onChange: (next: Partial<ActivityCallsFilter & { kind: EventKind | undefined }>) => void;
}

export function ActivityFilters({ filter, kind, canChooseKind, onChange }: ActivityFiltersProps) {
  const t = useT();
  const { data: keys = [] } = useQuery(apiKeysQuery);
  const { data: sources = [] } = useQuery(sourcesQuery);

  const agents: FilterOption[] = keys.map((key) => ({
    value: key.id,
    label: key.name ?? t("apiKeys.unnamed"),
    leading: <AgentChip name={key.name ?? ""} seed={key.id} hideName />,
  }));
  if (filter.keyId && !keys.some((key) => key.id === filter.keyId)) {
    agents.push({
      value: filter.keyId,
      label: t("activity.usage.removed.agent"),
      leading: <AgentChip name="" seed={filter.keyId} muted hideName />,
    });
  }

  const scope = (
    <>
      <FilterMenu
        label={t("activity.filters.agent")}
        allLabel={t("activity.filters.allAgents")}
        value={filter.keyId}
        onChange={(keyId) => onChange({ keyId, kind: undefined })}
        options={agents}
      />
      {canChooseKind && (
        <SegmentedControl<ActivityKind>
          label={t("activity.key.type")}
          value={kind}
          onChange={(next) => onChange(next === "tools" ? { kind: undefined } : { kind: next, source: undefined })}
          options={[
            { value: "tools", label: t("activity.key.types.tools") },
            { value: "http", label: t("activity.key.types.http") },
            { value: "all", label: t("activity.key.types.all") },
          ]}
        />
      )}
      {kind === "tools" && (
        <FilterMenu
          label={t("activity.filters.connector")}
          allLabel={t("activity.filters.allConnectors")}
          value={filter.source}
          onChange={(source) => onChange({ source })}
          options={sources.map((source) => ({
            value: source.name,
            label: source.name,
            leading: <ConnectorIcon name={source.name} icon={source.icon} artwork={source.artwork} size="sm" />,
          }))}
        />
      )}
    </>
  );
  const outcome = (
    <>
      <SegmentedControl<StatusValue>
        label={t("activity.filters.status")}
        value={filter.status ?? "all"}
        onChange={(status) => onChange({ status: status === "all" ? undefined : status })}
        options={[
          { value: "all", label: t("activity.filters.all") },
          { value: "ok", label: t("activity.filters.ok") },
          { value: "error", label: t("activity.filters.error") },
        ]}
      />
      {kind !== "tools" && filter.keyId ? (
        <KeyEventTotal keyId={filter.keyId} filter={eventFilterOf(kind, filter)} />
      ) : (
        <ActivityTotal filter={filter} />
      )}
    </>
  );
  const search = (
    <SearchField
      value={filter.query ?? ""}
      placeholder={t(kind === "tools" ? "activity.filters.search" : "activity.key.search")}
      onSearch={(query) => onChange({ query: query || undefined })}
      className={`lg:ml-auto lg:max-w-64 ${FILTER_SEARCH}`}
    />
  );

  if (canChooseKind)
    return (
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">{scope}</div>
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-2">{outcome}</div>
          {search}
        </div>
      </div>
    );

  return (
    <div className="flex flex-col gap-2 lg:flex-row lg:items-start">
      <div className="flex flex-wrap items-center gap-2">
        {scope}
        {outcome}
      </div>
      {search}
    </div>
  );
}
