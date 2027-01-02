import { AnimatePresence, m } from "motion/react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { Checkbox } from "@/components/ui/form/checkbox";
import { maskName, useNamesHidden } from "@/lib/hidden-names";
import { useT } from "@/lib/i18n";

interface ContextSelectProps {
  name: string;
  selected: boolean;
  onSelectedChange?: (selected: boolean) => void;
}

export function ContextSelect({ name, selected, onSelectedChange }: ContextSelectProps) {
  const t = useT();
  const hidden = useNamesHidden();

  return (
    <AnimatePresence initial={false}>
      {onSelectedChange && (
        <m.span
          key="select"
          initial={{ opacity: 0, width: 0 }}
          animate={{ opacity: 1, width: "auto" }}
          exit={{ opacity: 0, width: 0 }}
          transition={UI_SPRING}
          className="flex shrink-0 items-center pl-3"
        >
          <Checkbox
            checked={selected}
            onCheckedChange={onSelectedChange}
            label={t("memory.folders.selectMemory", { name: hidden ? maskName(name) : name })}
          />
        </m.span>
      )}
    </AnimatePresence>
  );
}
