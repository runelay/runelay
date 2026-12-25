import { LockIcon, UserIcon } from "@hugeicons/core-free-icons";
import type { MemoryFolderColor } from "@runelay/shared";
import { GlassTile, type GlassTileSize } from "@/components/ui/display/glass-tile";

interface SecretVaultTileProps {
  color?: MemoryFolderColor;
  size?: GlassTileSize;
}

export function SecretVaultTile({ color, size = "sm" }: SecretVaultTileProps) {
  return <GlassTile icon={color ? LockIcon : UserIcon} color={color ?? "gray"} size={size} />;
}
