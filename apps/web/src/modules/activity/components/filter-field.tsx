import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { Select, type SelectOption } from "@/components/ui/form/select";
import { cn } from "@/lib/utils";
import { FILTER_SELECT } from "@/modules/activity/constants/filter-surface.constants";

interface FilterFieldProps<T extends string> {
  icon: IconSvgElement;
  label: string;
  value: T;
  options: SelectOption<T>[];
  placeholder?: string;
  onChange: (value: T) => void;
}

export function FilterField<T extends string>({ icon, label, ...select }: FilterFieldProps<T>) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
        <HugeiconsIcon icon={icon} size={14} strokeWidth={1.8} aria-hidden />
        {label}
      </span>
      <Select label={label} className={cn(FILTER_SELECT, "w-full")} {...select} />
    </div>
  );
}
