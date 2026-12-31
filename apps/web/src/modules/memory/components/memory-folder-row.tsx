import type { MemoryView } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { FolderFact } from "@/modules/knowledge/folder-fact";
import { useMoveMemories } from "@/modules/memory/hooks/use-move-memories";

interface MemoryFolderRowProps {
  memory: MemoryView;
  editable: boolean;
}

export function MemoryFolderRow({ memory, editable }: MemoryFolderRowProps) {
  const t = useT();
  const move = useMoveMemories();

  return (
    <FolderFact
      folderId={memory.folderId}
      hint={t("memory.folders.rowDescription")}
      editable={editable}
      onChange={(folderId) => move.mutate({ slugs: [memory.slug], folderId })}
    />
  );
}
