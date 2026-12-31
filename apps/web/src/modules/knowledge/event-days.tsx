import type { KnowledgeEvent } from "@runelay/shared";
import { TABLE_BODY, TABLE_FRAME, TABLE_HEAD } from "@/components/ui/data/table-surface";
import { formatDayHeading } from "@/lib/format";
import { cn } from "@/lib/utils";
import { byDay } from "./event-line";
import { EventRow } from "./event-row";

interface EventDaysProps {
  rows: KnowledgeEvent[];
}

export function EventDays({ rows }: EventDaysProps) {
  return (
    <div className="grid min-w-0 gap-3">
      {byDay(rows).map((day) => (
        <section key={day.key} className={TABLE_FRAME}>
          <h2 className={cn(TABLE_HEAD, "flex items-center")}>
            <time dateTime={day.at}>{formatDayHeading(day.at)}</time>
          </h2>
          <ul className={TABLE_BODY}>
            {day.rows.map((row) => (
              <li key={row.id} className="list-row-lazy min-w-0">
                <EventRow row={row} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
