import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { cn } from "@/lib/utils";

interface StatusBadgeProps {
  icon: IconSvgElement;
  ink: string;
  surface: string;
  label: string;
}

export function StatusBadge({ icon, ink, surface, label }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex w-fit max-w-full shrink-0 items-center gap-1.5 rounded-sm px-2 py-0.5 text-[11px] font-medium leading-4",
        surface,
        ink,
      )}
    >
      <HugeiconsIcon icon={icon} className="shrink-0" size={13} strokeWidth={2} aria-hidden />
      {label}
    </span>
  );
}
