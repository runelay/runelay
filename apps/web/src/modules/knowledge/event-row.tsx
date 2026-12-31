import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { KnowledgeEvent } from "@runelay/shared";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { TABLE_ROW } from "@/components/ui/data/table-surface";
import { MaskedName } from "@/components/ui/display/masked-name";
import { formatTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { EventDetails } from "./event-details";
import { eventLine } from "./event-line";
import { Expand } from "./expand";

interface EventRowProps {
  row: KnowledgeEvent;
}

export function EventRow({ row }: EventRowProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { icon, ink, text } = eventLine(row, t);
  return (
    <article className="min-w-0">
      <div className={cn(TABLE_ROW, "flex min-h-11 items-center gap-3 py-1.5 pr-1.5 sm:min-h-10")}>
        <HugeiconsIcon icon={icon} size={16} strokeWidth={1.8} aria-hidden className={cn("shrink-0", ink)} />
        <p className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1 text-[13px]">
          <span className="min-w-0">{text}</span>
          {row.kind && row.slug && (
            <Link
              to={row.kind === "memory" ? "/memory/$slug" : "/skills/$slug"}
              params={{ slug: row.slug }}
              preload={false}
              className="flex max-w-full min-w-0 font-medium text-foreground outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring/40 focus-visible:after:ring-inset"
            >
              <MaskedName value={row.name || row.slug} />
            </Link>
          )}
        </p>
        <time dateTime={row.at} className="shrink-0">
          {formatTime(row.at)}
        </time>
        <button
          type="button"
          aria-expanded={open}
          aria-label={t("knowledge.details")}
          onClick={() => setOpen(!open)}
          className="relative z-10 flex size-11 shrink-0 items-center justify-center rounded-md outline-none transition-colors duration-200 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 sm:size-7"
        >
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            size={14}
            strokeWidth={1.8}
            aria-hidden
            className={cn("motion-safe:transition-transform motion-safe:duration-200", open && "rotate-180")}
          />
        </button>
      </div>
      <Expand open={open}>
        <EventDetails row={row} />
      </Expand>
    </article>
  );
}
