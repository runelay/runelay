import { CheckmarkCircle02Icon, FilterHorizontalIcon, Layers01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { RailAppsIcon } from "@/components/layout/rail-icons";
import { Button } from "@/components/ui/action/button";
import { Popover } from "@/components/ui/overlay/popover";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { ActivityCallsFilter } from "@/modules/activity/api/activity-calls.api";
import { ACTIVITY_KINDS, STATUS_OPTIONS } from "@/modules/activity/constants/activity-filters.constants";
import { FILTER_SURFACE } from "@/modules/activity/constants/filter-surface.constants";
import type { ActivityFiltersChange, ActivityKind } from "@/modules/activity/types/activity.types";
import { ConnectorIcon } from "@/modules/catalog/components/connector-icon";
import { sourcesQuery } from "@/modules/sources/api/sources.api";
import { FilterField } from "./filter-field";

interface ActivityFilterPopoverProps {
  filter: ActivityCallsFilter;
  kind: ActivityKind;
  canChooseKind: boolean;
  onChange: (next: ActivityFiltersChange) => void;
}

export function ActivityFilterPopover({ filter, kind, canChooseKind, onChange }: ActivityFilterPopoverProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { data: sources = [] } = useQuery(sourcesQuery);
  const ofTools = kind === "tools";
  const count = [!ofTools, ofTools && filter.source, filter.status].filter(Boolean).length;
  const active = count > 0 && t.plural("activity.filters.active", count);

  const changeKind = (next: ActivityKind) =>
    onChange(next === "tools" ? { kind: undefined } : { kind: next, source: undefined, memberId: undefined });

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      className="w-64 p-3"
      trigger={
        <Button
          variant="ghost"
          size="sm"
          aria-label={[t("activity.filters.menu"), active].filter(Boolean).join(", ")}
          className={cn("h-11 min-w-11 text-foreground sm:h-9 sm:min-w-9", FILTER_SURFACE)}
        >
          <HugeiconsIcon icon={FilterHorizontalIcon} strokeWidth={1.6} />
          <span className="max-sm:hidden">{t("activity.filters.menu")}</span>
          {count > 0 && <span className="text-[12px] text-muted-foreground tabular-nums">{count}</span>}
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        {canChooseKind && (
          <FilterField<ActivityKind>
            icon={Layers01Icon}
            label={t("activity.key.type")}
            value={kind}
            options={ACTIVITY_KINDS.map((value) => ({ value, label: t(`activity.key.types.${value}`) }))}
            onChange={changeKind}
          />
        )}
        {ofTools && (
          <FilterField
            icon={RailAppsIcon}
            label={t("activity.filters.connector")}
            value={filter.source ?? ""}
            placeholder={filter.source}
            options={[
              { value: "", label: t("activity.filters.allConnectors") },
              ...sources.map(({ name, icon, artwork }) => ({
                value: name,
                label: name,
                icon: <ConnectorIcon name={name} icon={icon} artwork={artwork} size="sm" />,
              })),
            ]}
            onChange={(source) => onChange({ source: source || undefined })}
          />
        )}
        <FilterField
          icon={CheckmarkCircle02Icon}
          label={t("activity.filters.status")}
          value={filter.status ?? "all"}
          options={STATUS_OPTIONS.map((value) => ({ value, label: t(`activity.filters.${value}`) }))}
          onChange={(status) => onChange({ status: status === "all" ? undefined : status })}
        />
        {count > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChange({ kind: undefined, source: undefined, status: undefined })}
            className="h-11 sm:h-8"
          >
            {t("activity.filters.clear")}
          </Button>
        )}
      </div>
    </Popover>
  );
}
