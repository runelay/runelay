import { Link } from "@tanstack/react-router";
import { useRef } from "react";
import { Tooltip } from "@/components/ui/overlay/tooltip";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface MemoryLinkChipProps {
  slug: string;
  broken?: boolean;
}

export function MemoryLinkChip({ slug, broken = false }: MemoryLinkChipProps) {
  const t = useT();
  const name = useRef<HTMLSpanElement>(null);
  const className = cn(
    "flex min-h-11 min-w-0 shrink-0 items-center rounded-md px-2 font-mono text-[12px] transition-colors duration-200 sm:min-h-7",
    broken
      ? "bg-destructive/10 text-destructive line-through decoration-destructive/40"
      : "bg-foreground/[0.06] text-foreground hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/25",
  );

  const caption = (
    <span className="flex min-w-0 items-center">
      [[
      <span ref={name} className="truncate">
        {slug}
      </span>
      ]]
    </span>
  );
  const full = `[[${slug}]]`;
  return (
    <Tooltip
      content={broken ? `${full} · ${t("memory.links.missing")}` : full}
      contentClassName="font-mono [overflow-wrap:anywhere]"
      when={() => broken || (!!name.current && name.current.scrollWidth > name.current.clientWidth)}
    >
      {broken ? (
        <span className={className}>{caption}</span>
      ) : (
        <Link to="/memory/$slug" params={{ slug }} className={className}>
          {caption}
        </Link>
      )}
    </Tooltip>
  );
}
