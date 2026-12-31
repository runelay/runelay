import { MEMORY_FOLDER_NONE, type MemoryFolderView } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import type { ActiveFilter } from "@/modules/activity/components/active-filters";
import { MemoryFolderIcon } from "@/modules/memory/components/memory-folder-icon";
import { findFolder } from "@/modules/memory/utils/memory-folders";

export function useFolderFilter(
  folders: MemoryFolderView[],
  id: string | undefined,
  onRemove: () => void,
): ActiveFilter[] {
  const t = useT();
  if (!id) return [];
  const folder = findFolder(folders, id);
  const label = t("memory.folders.field");
  const value = folder?.name ?? (id === MEMORY_FOLDER_NONE ? t("memory.folders.none") : label);
  const leading = <MemoryFolderIcon color={folder?.color} image={folder?.image} size="xs" />;
  return [{ id: "folder", label, value, leading, onRemove }];
}
