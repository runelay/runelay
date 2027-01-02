import type { MemoryFolderView, MemoryListItemView } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { MEMORY_TYPE_ICON, MEMORY_TYPE_LABEL } from "@/modules/memory/constants/memory.constants";
import { ContextRow } from "./context-row";
import { ContextSelect } from "./context-select";

interface MemoryRowProps {
  memory: MemoryListItemView;
  folder?: MemoryFolderView;
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
}

export function MemoryRow({ memory, folder, selected = false, onSelectedChange }: MemoryRowProps) {
  const t = useT();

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
      leading={<ContextSelect name={memory.name} selected={selected} onSelectedChange={onSelectedChange} />}
    />
  );
}
