import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { IconAction } from "@/components/ui/action/icon-action";
import { UI_SPRING } from "@/components/ui/display/spring";
import { Checkbox } from "@/components/ui/form/checkbox";
import { useT } from "@/lib/i18n";

interface ContextBulkBarProps {
  all: string[];
  chosen: string[];
  onChange: (slugs: string[]) => void;
  onDone: () => void;
  children: ReactNode;
}

export function ContextBulkBar({ all, chosen, onChange, onDone, children }: ContextBulkBarProps) {
  const t = useT();
  const none = chosen.length === 0;

  return (
    <m.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={UI_SPRING}
      className="@container sticky top-(--list-top) z-6 bg-background"
    >
      <div className="flex h-12 items-center gap-3 pl-3">
        <Checkbox
          checked={chosen.length === all.length ? true : none ? false : "indeterminate"}
          onCheckedChange={(next) => onChange(next ? all : [])}
          label={t("teams.bulk.selectAll")}
        />
        <span aria-live="polite" className="min-w-0 flex-1 truncate text-[13px] font-medium tabular-nums">
          {none ? t("teams.bulk.selectAll") : t.plural("teams.bulk.selected", chosen.length)}
        </span>
        <div className="flex shrink-0 items-center gap-0.5">
          {!none && children}
          <IconAction
            icon={Cancel01Icon}
            label={t("common.actions.cancel")}
            className="pointer-coarse:size-11"
            onClick={onDone}
          />
        </div>
      </div>
    </m.div>
  );
}
