import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import type { ReactNode } from "react";

interface ShareOptionRowProps {
  icon: IconSvgElement;
  label: string;
  children: ReactNode;
}

export function ShareOptionRow({ icon, label, children }: ShareOptionRowProps) {
  return (
    <div className="flex h-13 items-center justify-between gap-3 pr-2.5 pl-3.5">
      <span aria-hidden className="flex min-w-0 items-center gap-3 text-sm">
        <HugeiconsIcon icon={icon} size={18} strokeWidth={1.6} className="shrink-0 text-muted-foreground" />
        <span className="truncate">{label}</span>
      </span>
      {children}
    </div>
  );
}
