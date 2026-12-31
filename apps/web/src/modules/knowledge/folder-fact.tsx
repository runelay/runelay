import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { MemoryFolderIcon } from "@/modules/memory/components/memory-folder-icon";
import { MemoryFolderLock } from "@/modules/memory/components/memory-folder-lock";
import { MemoryFolderPicker } from "@/modules/memory/components/memory-folder-picker";
import { findFolder } from "@/modules/memory/utils/memory-folders";
import { DetailFact, FACT_ACTION } from "./detail-fact";

interface FolderFactProps {
  folderId: string | null;
  hint: string;
  editable: boolean;
  onChange: (folderId: string | null) => void;
}

export function FolderFact({ folderId, hint, editable, onChange }: FolderFactProps) {
  const t = useT();
  const { data: folders = [] } = useQuery(memoryFoldersQuery);
  const folder = findFolder(folders, folderId);
  const name = <span className="min-w-0 truncate">{folder?.name ?? t("memory.folders.none")}</span>;

  return (
    <DetailFact label={t("memory.folders.field")} hint={hint}>
      {editable ? (
        <MemoryFolderPicker
          folders={folders}
          value={folderId}
          onChange={onChange}
          trigger={
            <Button type="button" variant="ghost" size="sm" className={FACT_ACTION}>
              <MemoryFolderIcon color={folder?.color} image={folder?.image} />
              {name}
              <HugeiconsIcon icon={ArrowDown01Icon} size={14} strokeWidth={1.6} aria-hidden />
            </Button>
          }
        />
      ) : (
        <span className="flex min-w-0 items-center gap-1.5">
          <MemoryFolderIcon color={folder?.color} image={folder?.image} />
          {name}
        </span>
      )}
      <AnimatePresence initial={false}>{folder?.roleIds && <MemoryFolderLock key="lock" />}</AnimatePresence>
    </DetailFact>
  );
}
