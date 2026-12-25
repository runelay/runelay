import { Folder01Icon } from "@hugeicons/core-free-icons";
import type { MemoryFolderColor } from "@runelay/shared";
import { GlassTile, type GlassTileSize } from "@/components/ui/display/glass-tile";

interface MemoryFolderIconProps {
  color?: MemoryFolderColor;
  size?: GlassTileSize;
}

export function MemoryFolderIcon({ color = "gray", size = "sm" }: MemoryFolderIconProps) {
  return <GlassTile icon={Folder01Icon} color={color} size={size} />;
}
