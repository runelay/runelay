import { FolderTransferIcon } from "@hugeicons/core-free-icons";
import type { MemoryFolderView } from "@runelay/shared";
import { BulkAction } from "@/components/ui/action/bulk-action";
import { useT } from "@/lib/i18n";
import { ContextBulkBar } from "@/modules/memory/components/context-bulk-bar";
import { MemoryFolderPicker } from "@/modules/memory/components/memory-folder-picker";
import { useMoveSkills } from "@/modules/skills/hooks/use-move-skills";

interface SkillBulkBarProps {
  all: string[];
  chosen: string[];
  folders: MemoryFolderView[];
  onChange: (slugs: string[]) => void;
  onDone: () => void;
}

export function SkillBulkBar({ all, chosen, folders, onChange, onDone }: SkillBulkBarProps) {
  const t = useT();
  const move = useMoveSkills();

  return (
    <ContextBulkBar all={all} chosen={chosen} onChange={onChange} onDone={onDone}>
      <MemoryFolderPicker
        folders={folders}
        align="end"
        onChange={(folderId) => {
          move.mutate({ slugs: chosen, folderId });
          onDone();
        }}
        trigger={<BulkAction icon={FolderTransferIcon} label={t("memory.folders.move")} />}
      />
    </ContextBulkBar>
  );
}
