import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";
import { UI_SPRING } from "@/components/ui/display/spring";

interface ContextItemsProps<T> {
  items: T[];
  children: (item: T) => ReactNode;
}

export function ContextItems<T extends { slug: string }>({ items, children }: ContextItemsProps<T>) {
  return (
    <ul className="@container flex flex-col">
      <AnimatePresence initial={false}>
        {items.map((item) => (
          <m.li
            key={item.slug}
            layout
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ ...UI_SPRING, mass: 0.7 }}
            className="list-row-lazy overflow-hidden"
          >
            {children(item)}
          </m.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
