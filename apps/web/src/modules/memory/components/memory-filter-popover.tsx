import { PinIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { MemoryType, Visibility } from "@runelay/shared";
import { useId } from "react";
import { RailBookIcon } from "@/components/layout/rail-icons";
import { Button } from "@/components/ui/action/button";
import { Switch } from "@/components/ui/form/switch";
import { useT } from "@/lib/i18n";
import { FilterPopover } from "@/modules/knowledge/filter-popover";
import { MEMORY_TYPE_ICON, MEMORY_TYPE_OPTIONS } from "@/modules/memory/constants/memory.constants";
import { VisibilityField } from "./visibility-field";

export interface MemoryFilters {
  type?: MemoryType;
  pinned?: boolean;
  visibility?: Visibility;
}

interface MemoryFilterPopoverProps extends MemoryFilters {
  onChange: (filters: MemoryFilters) => void;
}

const OPTIONS = [
  { value: undefined, label: "memory.filters.all", icon: RailBookIcon } as const,
  ...MEMORY_TYPE_OPTIONS.map((option) => ({ ...option, icon: MEMORY_TYPE_ICON[option.value] })),
];

export function MemoryFilterPopover({ type, pinned = false, visibility, onChange }: MemoryFilterPopoverProps) {
  const t = useT();
  const pinnedId = useId();
  const current = { type, pinned, visibility };

  return (
    <FilterPopover active={Boolean(type || pinned || visibility)} onClear={() => onChange({})}>
      <fieldset className="flex flex-col gap-0.5">
        <legend className="sr-only">{t("memory.fields.type")}</legend>
        {OPTIONS.map(({ value, label, icon }) => (
          <Button
            key={label}
            variant="ghost"
            size="sm"
            className="min-h-11 justify-start sm:min-h-8"
            aria-pressed={type === value}
            onClick={() => onChange({ ...current, type: value })}
          >
            <HugeiconsIcon icon={icon} strokeWidth={1.6} aria-hidden />
            <span className="flex-1 text-left">{t(label)}</span>
            {type === value && <HugeiconsIcon icon={Tick02Icon} strokeWidth={1.6} aria-hidden />}
          </Button>
        ))}
      </fieldset>
      <div className="mt-1 flex min-h-11 items-center justify-between gap-3 px-2.5 sm:min-h-10">
        <label htmlFor={pinnedId} className="flex items-center gap-1.5 text-[13px] font-medium">
          <HugeiconsIcon icon={PinIcon} size={16} strokeWidth={1.6} className="text-muted-foreground" aria-hidden />
          {t("memory.filters.pinned")}
        </label>
        <Switch
          id={pinnedId}
          checked={pinned}
          onCheckedChange={(checked) => onChange({ ...current, pinned: checked })}
          label={t("memory.filters.pinned")}
        />
      </div>
      <VisibilityField value={visibility} onChange={(next) => onChange({ ...current, visibility: next })} />
    </FilterPopover>
  );
}
