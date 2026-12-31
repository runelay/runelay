import { HugeiconsIcon } from "@hugeicons/react";
import type { KnowledgeEvent } from "@runelay/shared";
import { Link } from "@tanstack/react-router";
import { TABLE_ROW } from "@/components/ui/data/table-surface";
import { MaskedName } from "@/components/ui/display/masked-name";
import { formatDateTime, formatRelative } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { MEMORY_USAGE_GRID } from "@/modules/activity/constants/usage.constants";
import { EventAuthor } from "./event-author";
import { lineOf } from "./event-line";

interface MemoryUsageRowProps {
  row: KnowledgeEvent;
}

export function MemoryUsageRow({ row }: MemoryUsageRowProps) {
  const t = useT();
  const { icon, ink, verb = "knowledge.verbs.other" } = lineOf(row);
  return (
    <tr className={cn(MEMORY_USAGE_GRID, TABLE_ROW, "list-row-lazy")}>
      <td className="flex min-h-6 min-w-0 items-center gap-2.5">
        <HugeiconsIcon icon={icon} size={16} strokeWidth={1.8} aria-hidden className={cn("shrink-0", ink)} />
        <span className="truncate text-[13px]">{t(verb)}</span>
      </td>
      <td className="order-3 flex min-w-0 basis-full pl-6.5 @xl:order-none @xl:pl-0">
        {row.slug && (
          <Link
            to="/memory/$slug"
            params={{ slug: row.slug }}
            preload={false}
            className="flex min-w-0 text-[13px] font-medium text-foreground outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring/25 focus-visible:after:ring-inset"
          >
            <MaskedName value={row.name || row.slug} />
          </Link>
        )}
      </td>
      <td className="order-1 min-w-0 grow basis-0 @xl:order-none">
        <EventAuthor row={row} />
      </td>
      <td className="order-2 text-right whitespace-nowrap @xl:order-none">
        <time dateTime={row.at} title={formatDateTime(row.at)} className="pointer-fine:relative pointer-fine:z-1">
          {formatRelative(row.at)}
        </time>
      </td>
    </tr>
  );
}
