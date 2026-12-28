import { PencilEdit02Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MEMORY_FOLDER_COLORS, type MemoryFolderColor } from "@runelay/shared";
import { ToggleGroup } from "radix-ui";
import { type ReactNode, useState } from "react";
import { TILE_CLASS } from "@/components/ui/display/glass-tile";
import { Popover } from "@/components/ui/overlay/popover";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { FOLDER_COLOR_LABEL } from "@/modules/memory/constants/memory-folder.constants";
import { MemoryFolderIcon } from "./memory-folder-icon";
import { MemoryFolderPhotoButton } from "./memory-folder-photo-button";

interface MemoryFolderColorPickerProps {
  value: MemoryFolderColor;
  onChange: (color: MemoryFolderColor) => void;
  icon?: ReactNode;
  image?: string | null;
  onImageChange?: (image: string | null) => void;
}

export function MemoryFolderColorPicker({ value, onChange, icon, image, onImageChange }: MemoryFolderColorPickerProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const colorLabel = `${t("memory.folders.color")}: ${t(FOLDER_COLOR_LABEL[value])}`;
  const label = onImageChange ? t("memory.folders.changeIcon") : colorLabel;

  const choose = (next: string) => {
    const color = MEMORY_FOLDER_COLORS.find((item) => item === next);
    if (color) {
      onChange(color);
      onImageChange?.(null);
    }
    setOpen(false);
  };

  const pickPhoto = (photo: string) => {
    onImageChange?.(photo);
    setOpen(false);
  };

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button
          type="button"
          aria-label={label}
          title={label}
          className="relative flex size-11 shrink-0 items-center justify-center rounded-md bg-muted/60 outline-none transition-[background-color,box-shadow,scale] duration-200 hover:bg-muted active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring/30 sm:size-9 dark:bg-input/40 dark:hover:bg-input/60"
        >
          {icon ?? <MemoryFolderIcon color={value} image={image} size="md" />}
          {onImageChange && (
            <span
              aria-hidden
              className="absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full bg-foreground text-background"
            >
              <HugeiconsIcon icon={PencilEdit02Icon} size={10} strokeWidth={2.4} />
            </span>
          )}
        </button>
      }
    >
      {onImageChange && (
        <div className="flex flex-col gap-2 pb-1.5">
          <MemoryFolderPhotoButton replacing={Boolean(image)} onPick={pickPhoto} />
          <p className="text-center text-xs text-muted-foreground">{t("memory.folders.orColor")}</p>
        </div>
      )}
      <ToggleGroup.Root
        type="single"
        value={image ? "" : value}
        onValueChange={choose}
        aria-label={t("memory.folders.color")}
        className="grid grid-cols-3 justify-items-center gap-0.5 outline-none"
      >
        {MEMORY_FOLDER_COLORS.map((color) => (
          <ToggleGroup.Item
            key={color}
            value={color}
            aria-label={t(FOLDER_COLOR_LABEL[color])}
            title={t(FOLDER_COLOR_LABEL[color])}
            className="flex size-11 items-center justify-center rounded-md outline-none transition-[background-color,scale] duration-200 hover:bg-foreground/5 active:scale-95 focus-visible:ring-2 focus-visible:ring-ring/30 sm:size-9"
          >
            <span
              aria-hidden
              className={cn(
                "flex size-6 items-center justify-center rounded-full tile-glass sm:size-5",
                TILE_CLASS[color],
              )}
            >
              {color === value && !image && <HugeiconsIcon icon={Tick02Icon} size={13} strokeWidth={2.6} />}
            </span>
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </Popover>
  );
}
