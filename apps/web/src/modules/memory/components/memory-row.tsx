import type { MemoryFolderView, MemoryListItemView } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { Checkbox } from "@/components/ui/form/checkbox";
import { maskName, useNamesHidden } from "@/lib/hidden-names";
import { useT } from "@/lib/i18n";
import { MEMORY_TYPE_ICON, MEMORY_TYPE_LABEL } from "@/modules/memory/constants/memory.constants";
import { ContextRow } from "./context-row";

interface MemoryRowProps {
  memory: MemoryListItemView;
  folder?: MemoryFolderView;
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
}

export function MemoryRow({ memory, folder, selected = false, onSelectedChange }: MemoryRowProps) {
  const t = useT();
  const hidden = useNamesHidden();

  return (
    <ContextRow
      to="/memory/$slug"
      item={memory}
      icon={MEMORY_TYPE_ICON[memory.type]}
      iconLabel={t(MEMORY_TYPE_LABEL[memory.type])}
      folder={folder}
      pinned={memory.pinned}
      selected={selected}
      onPick={onSelectedChange && (() => onSelectedChange(!selected))}
      leading={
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
                label={t("memory.folders.selectMemory", { name: hidden ? maskName(memory.name) : memory.name })}
              />
            </m.span>
          )}
        </AnimatePresence>
      }
    />
  );
}
