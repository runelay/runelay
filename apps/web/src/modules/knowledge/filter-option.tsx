import { Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { Button } from "@/components/ui/action/button";
import { cn } from "@/lib/utils";

interface FilterOptionProps {
  icon: IconSvgElement;
  ink?: string;
  selected: boolean;
  label: string;
  choose: () => void;
}

export function FilterOption({ icon, ink, selected, label, choose }: FilterOptionProps) {
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      aria-pressed={selected}
      className={cn("min-h-11 justify-start gap-2.5 sm:min-h-8", selected && "text-foreground")}
      onClick={choose}
    >
      <HugeiconsIcon icon={icon} strokeWidth={1.8} className={cn("size-4", ink)} aria-hidden />
      <span className="min-w-0 flex-1 truncate text-left">{label}</span>
      {selected && <HugeiconsIcon icon={Tick02Icon} aria-hidden />}
    </Button>
  );
}
