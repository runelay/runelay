import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import type { ReactNode } from "react";
import { TABLE_ROW } from "@/components/ui/data/table-surface";
import { formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

export const LIBRARY_ROW = cn(
  TABLE_ROW,
  "flex w-full min-w-0 items-center gap-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset",
);

interface LibraryRowProps {
  icon: IconSvgElement;
  title: string;
  detail: string;
  badge: ReactNode;
  at: string;
}

export function LibraryRow({ icon, title, detail, badge, at }: LibraryRowProps) {
  return (
    <>
      <HugeiconsIcon icon={icon} size={18} strokeWidth={1.7} aria-hidden className="mt-0.5 shrink-0 self-start" />
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="truncate text-[13px] font-medium text-foreground">{title}</span>
        <span className="truncate">{detail}</span>
      </span>
      {badge}
      <time dateTime={at} title={formatDateTime(at)} className="hidden w-20 shrink-0 text-right sm:block">
        {formatRelative(at)}
      </time>
      <HugeiconsIcon icon={ArrowRight01Icon} size={15} strokeWidth={1.8} aria-hidden className="shrink-0" />
    </>
  );
}
