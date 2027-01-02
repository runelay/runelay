import { Delete02Icon, FolderTransferIcon, SquareLock02Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import type { MemoryFolderView, Visibility } from "@runelay/shared";
import { useState } from "react";
import { BulkAction } from "@/components/ui/action/bulk-action";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { useT } from "@/lib/i18n";
import { useDeleteMemories } from "@/modules/memory/hooks/use-delete-memories";
import { useMoveMemories } from "@/modules/memory/hooks/use-move-memories";
import { useSetMemoriesVisibility } from "@/modules/memory/hooks/use-set-memories-visibility";
import { useCan } from "@/modules/teams/hooks/use-can";
import { useCanPrivatize } from "@/modules/teams/hooks/use-can-privatize";
import { ContextBulkBar } from "./context-bulk-bar";
import { MemoryFolderPicker } from "./memory-folder-picker";

interface MemoryBulkBarProps {
  all: string[];
  chosen: string[];
  folders: MemoryFolderView[];
  onChange: (slugs: string[]) => void;
  onDone: () => void;
}

export function MemoryBulkBar({ all, chosen, folders, onChange, onDone }: MemoryBulkBarProps) {
  const t = useT();
  const move = useMoveMemories();
  const visibility = useSetMemoriesVisibility();
  const canPrivatize = useCanPrivatize("memories");
  const remove = useDeleteMemories();
  const canDelete = useCan("memories.delete");
  const [confirming, setConfirming] = useState(false);
  const [sharing, setSharing] = useState(false);

  const changeVisibility = (next: Visibility) => {
    visibility.mutate({ slugs: chosen, visibility: next });
    onDone();
  };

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
      {canPrivatize ? (
        <BulkAction icon={UserGroupIcon} label={t("teams.bulk.share")} onClick={() => changeVisibility("shared")} />
      ) : (
        <ConfirmPopover
          open={sharing}
          onOpenChange={setSharing}
          trigger={<BulkAction icon={UserGroupIcon} label={t("teams.bulk.share")} />}
          title={t.plural("memory.share.bulkTitle", chosen.length)}
          description={t("memory.share.description")}
          confirmLabel={t("memory.share.confirm")}
          onConfirm={() => changeVisibility("shared")}
        />
      )}
      {canPrivatize && (
        <BulkAction
          icon={SquareLock02Icon}
          label={t("teams.bulk.makePrivate")}
          onClick={() => changeVisibility("private")}
        />
      )}
      {canDelete && (
        <ConfirmPopover
          open={confirming}
          onOpenChange={setConfirming}
          trigger={<BulkAction icon={Delete02Icon} label={t("memory.delete.label")} />}
          title={t.plural("memory.bulk.deleteTitle", chosen.length)}
          description={t("memory.bulk.deleteDescription")}
          confirmLabel={t("memory.delete.label")}
          onConfirm={() => {
            remove.mutate({ slugs: chosen });
            onDone();
          }}
        />
      )}
    </ContextBulkBar>
  );
}
