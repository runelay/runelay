import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { cn } from "@/lib/utils";
import type { ActivityLayout } from "@/modules/activity/types/activity.types";
import { ActivityHeader } from "./activity-header";

interface ActivityRowsProps<T> {
  layout: ActivityLayout;
  items: T[];
  dimmed?: boolean;
  renderRow: (item: T) => ReactNode;
  children?: ReactNode;
}

export function ActivityRows<T extends { id: string | number }>({
  layout,
  items,
  dimmed = false,
  renderRow,
  children,
}: ActivityRowsProps<T>) {
  return (
    <div className={cn("flex flex-col gap-2 transition-opacity duration-200", dimmed && "opacity-60")}>
      <div className="flex flex-col rounded-xl bg-muted/60 p-1 dark:bg-card">
        <ActivityHeader layout={layout} />
        <ul className="flex flex-col rounded-lg bg-background p-1 shadow-xs dark:bg-muted/40">
          <AnimatePresence initial={false}>
            {items.map((item) => (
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
      </div>
      {children}
    </div>
  );
}
