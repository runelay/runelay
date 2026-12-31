import { ListViewIcon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { useT } from "@/lib/i18n";
import { FilterOption } from "./filter-option";

interface FilterGroupProps<T extends string> {
  label: string;
  value: T | undefined;
  options: readonly { value: T; label: string; icon: IconSvgElement; ink?: string }[];
  onChange: (value: T | undefined) => void;
}

export function FilterGroup<T extends string>({ label, value, options, onChange }: FilterGroupProps<T>) {
  const t = useT();
  return (
    <fieldset className="mt-1 grid gap-0.5 first:mt-0">
      <legend className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">{label}</legend>
      <FilterOption
        icon={ListViewIcon}
        selected={value === undefined}
        label={t("knowledge.all")}
        choose={() => onChange(undefined)}
      />
      {options.map((option) => (
        <FilterOption
          key={option.value}
          icon={option.icon}
          ink={option.ink}
          selected={value === option.value}
          label={option.label}
          choose={() => onChange(option.value)}
        />
      ))}
    </fieldset>
  );
}
