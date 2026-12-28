import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { MemoryFolderView } from "@runelay/shared";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Popover } from "@/components/ui/overlay/popover";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { findFolder } from "@/modules/memory/utils/memory-folders";
import { MemoryFolderIcon } from "./memory-folder-icon";
import { MemoryFolderPanel } from "./memory-folder-panel";

interface MemoryFolderPickerProps {
  folders: MemoryFolderView[];
  value?: string | null;
  onChange: (folderId: string | null) => void;
  noneLabel?: string;
  trigger?: ReactNode;
  align?: "start" | "center" | "end";
  side?: "top" | "bottom";
  className?: string;
}

export function MemoryFolderPicker({
  folders,
  value,
  onChange,
  noneLabel,
  trigger,
  align = "start",
  side = "bottom",
  className,
}: MemoryFolderPickerProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const current = findFolder(folders, value);
  const none = noneLabel ?? t("memory.folders.none");
  const selected = value === undefined ? undefined : (current?.id ?? null);

  const choose = (folderId: string | null) => {
    setOpen(false);
    if (folderId !== value) onChange(folderId);
  };

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align={align}
      side={side}
      modal
      className="w-72"
      trigger={
        trigger ?? (
          <Button type="button" variant="glass" size="sm" className={cn("max-w-full justify-start", className)}>
            <MemoryFolderIcon color={current?.color} image={current?.image} />
            <span className="min-w-0 truncate">{current?.name ?? none}</span>
            <HugeiconsIcon icon={ArrowDown01Icon} strokeWidth={1.6} className="text-muted-foreground" aria-hidden />
          </Button>
        )
      }
    >
      <MemoryFolderPanel folders={folders} selected={selected} noneLabel={none} onPick={choose} />
    </Popover>
  );
}
