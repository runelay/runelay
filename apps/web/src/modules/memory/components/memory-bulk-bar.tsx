import {
  Cancel01Icon,
  Delete02Icon,
  FolderTransferIcon,
  SquareLock02Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import type { MemoryFolderView, Visibility } from "@runelay/shared";
import { m } from "motion/react";
import { useState } from "react";
import { BulkAction } from "@/components/ui/action/bulk-action";
import { IconAction } from "@/components/ui/action/icon-action";
import { UI_SPRING } from "@/components/ui/display/spring";
import { Checkbox } from "@/components/ui/form/checkbox";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { useT } from "@/lib/i18n";
import { useDeleteMemories } from "@/modules/memory/hooks/use-delete-memories";
import { useMoveMemories } from "@/modules/memory/hooks/use-move-memories";
import { useSetMemoriesVisibility } from "@/modules/memory/hooks/use-set-memories-visibility";
import { useCan } from "@/modules/teams/hooks/use-can";
import { useCanPrivatize } from "@/modules/teams/hooks/use-can-privatize";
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
  const none = chosen.length === 0;

  const changeVisibility = (next: Visibility) => {
    visibility.mutate({ slugs: chosen, visibility: next });
    onDone();
  };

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
          {!none && (
            <>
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
                <BulkAction
                  icon={UserGroupIcon}
                  label={t("teams.bulk.share")}
                  onClick={() => changeVisibility("shared")}
                />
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
            </>
          )}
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
