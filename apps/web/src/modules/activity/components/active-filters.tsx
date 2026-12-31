import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/action/button";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { FilterChip } from "./filter-chip";

export interface ActiveFilter {
  id: string;
  label: string;
  value: string;
  leading?: ReactNode;
  onRemove: () => void;
}

interface ActiveFiltersProps {
  filters: ActiveFilter[];
  onClear: () => void;
}

export function ActiveFilters({ filters, onClear }: ActiveFiltersProps) {
  const t = useT();

  return (
    <AnimatePresence initial={false}>
      {filters.length > 0 && (
        <m.section
          aria-label={t("activity.filters.applied")}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ ...UI_SPRING, mass: 0.7 }}
          className="overflow-hidden"
        >
          <div className="flex items-start gap-2 pt-2 pr-0.5 pb-0.5">
            <ul className="flex min-w-0 flex-1 flex-wrap gap-1 p-0.5">
              <AnimatePresence initial={false}>
                {filters.map(({ id, label, value, leading, onRemove }) => (
                  <FilterChip
                    key={id}
                    removeLabel={t("activity.filters.remove", { label, value })}
                    leading={leading}
                    onRemove={onRemove}
                  >
                    <span className="max-w-56 truncate">{value}</span>
                  </FilterChip>
                ))}
              </AnimatePresence>
            </ul>
            <Button variant="ghost" size="sm" className="pointer-coarse:h-11" onClick={onClear}>
              {t("activity.filters.clear")}
            </Button>
          </div>
        </m.section>
      )}
    </AnimatePresence>
  );
}
