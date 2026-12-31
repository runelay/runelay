import { MEMORY_FOLDER_NONE } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence } from "motion/react";
import { MaskedName } from "@/components/ui/display/masked-name";
import { useT } from "@/lib/i18n";
import type { MemoryUsageFilter } from "@/modules/activity/api/activity-usage.api";
import { FilterChip } from "@/modules/activity/components/filter-chip";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { findFolder } from "@/modules/memory/utils/memory-folders";

interface MemoryUsageChipsProps {
  filter: MemoryUsageFilter;
  memoryName?: string | null;
  onChange: (next: Partial<MemoryUsageFilter>) => void;
}

export function MemoryUsageChips({ filter, memoryName, onChange }: MemoryUsageChipsProps) {
  const t = useT();
  const { folder, memory } = filter;
  const named = Boolean(folder && folder !== MEMORY_FOLDER_NONE);
  const folders = useQuery({ ...memoryFoldersQuery, enabled: named });
  if (!folder && !memory) return null;
  const missing = folders.isPending ? "…" : t("knowledge.unnamed");
  const folderName = named ? (findFolder(folders.data, folder)?.name ?? missing) : t("knowledge.noFolder");
  const name = memoryName || memory || "";
  return (
    <ul aria-label={t("activity.filters.applied")} className="flex flex-wrap gap-1">
      <AnimatePresence initial={false}>
        {folder && (
          <FilterChip
            key="folder"
            className="rounded-sm"
            removeLabel={t("activity.filters.remove", { label: t("knowledge.folderLabel"), value: folderName })}
            onRemove={() => onChange({ folder: undefined })}
          >
            <span className="max-w-56 truncate">{folderName}</span>
          </FilterChip>
        )}
        {memory && (
          <FilterChip
            key="memory"
            className="rounded-sm"
            removeLabel={t("activity.filters.remove", { label: t("knowledge.memory"), value: name })}
            onRemove={() => onChange({ memory: undefined })}
          >
            <MaskedName value={name} className="max-w-56" />
          </FilterChip>
        )}
      </AnimatePresence>
    </ul>
  );
}
