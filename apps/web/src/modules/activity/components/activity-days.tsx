import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { formatDay, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

interface ActivityDaysProps<T> {
  items: T[];
  dimmed?: boolean;
  renderRow: (item: T) => ReactNode;
  children?: ReactNode;
}

export function ActivityDays<T extends { id: string | number; createdAt: string }>({
  items,
  dimmed = false,
  renderRow,
  children,
}: ActivityDaysProps<T>) {
  const days = Map.groupBy(items, (item) => item.createdAt.slice(0, 10));

  return (
    <div className={cn("flex flex-col gap-4 transition-opacity duration-200", dimmed && "opacity-60")}>
      {[...days].map(([day, dayItems]) => (
        <section key={day} className="flex flex-col rounded-xl bg-muted/60 p-1 dark:bg-card">
          <header className="flex min-h-8 items-center justify-between px-2.5 text-[12px] font-medium text-muted-foreground">
            <span>{formatDay(dayItems[0]?.createdAt ?? day)}</span>
            <span className="tabular-nums">{formatNumber(dayItems.length)}</span>
          </header>
          <ul className="flex flex-col rounded-lg bg-background p-1 shadow-xs dark:bg-muted/40">
            <AnimatePresence initial={false}>
              {dayItems.map((item) => (
                <m.li
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ ...UI_SPRING, mass: 0.7 }}
                  className="list-row-lazy overflow-hidden"
                >
                  {renderRow(item)}
                </m.li>
              ))}
            </AnimatePresence>
          </ul>
        </section>
      ))}
      {children}
    </div>
  );
}
