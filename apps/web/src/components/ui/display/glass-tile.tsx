import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import type { MemoryFolderColor } from "@runelay/shared";
import { cn } from "@/lib/utils";

export const TILE_CLASS: Record<MemoryFolderColor, string> = {
  yellow: "[--tile-from:var(--tile-yellow-from)] [--tile-to:var(--tile-yellow-to)]",
  blue: "[--tile-from:var(--tile-blue-from)] [--tile-to:var(--tile-blue-to)]",
  green: "[--tile-from:var(--tile-green-from)] [--tile-to:var(--tile-green-to)]",
  pink: "[--tile-from:var(--tile-pink-from)] [--tile-to:var(--tile-pink-to)]",
  purple: "[--tile-from:var(--tile-purple-from)] [--tile-to:var(--tile-purple-to)]",
  orange: "[--tile-from:var(--tile-orange-from)] [--tile-to:var(--tile-orange-to)]",
  teal: "[--tile-from:var(--tile-teal-from)] [--tile-to:var(--tile-teal-to)]",
  red: "[--tile-from:var(--tile-red-from)] [--tile-to:var(--tile-red-to)]",
  gray: "[--tile-from:var(--tile-gray-from)] [--tile-to:var(--tile-gray-to)]",
};

export type GlassTileSize = "xs" | "sm" | "md" | "picker" | "panel" | "lg" | "hero";

interface GlassTileProps {
  icon: IconSvgElement;
  color: MemoryFolderColor;
  size: GlassTileSize;
  image?: string | null;
}

const SIZE: Record<GlassTileSize, { className: string; icon: number }> = {
  xs: { className: "size-4 rounded-sm tile-glass", icon: 11 },
  sm: { className: "size-5 rounded-sm tile-glass", icon: 13 },
  md: { className: "size-7.5 rounded-md tile-glass", icon: 18 },
  picker: { className: "size-9 rounded-[10px] tile-glass", icon: 22 },
  panel: { className: "size-11 rounded-xl tile-glass tile-glass-lifted", icon: 25 },
  lg: { className: "size-13 rounded-xl tile-glass tile-glass-lifted", icon: 30 },
  hero: { className: "size-16 rounded-xl tile-glass tile-glass-hero", icon: 36 },
};

const isSolid = (icon: IconSvgElement) => icon.every(([, { stroke }]) => stroke === undefined);

export function GlassTile({ icon, color, size, image }: GlassTileProps) {
  const { className, icon: iconSize } = SIZE[size];

  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center", TILE_CLASS[color], className)}>
      {image ? (
        <img src={image} alt="" draggable={false} className="size-full rounded-[inherit] object-cover" />
      ) : (
        <HugeiconsIcon icon={icon} size={iconSize} strokeWidth={isSolid(icon) ? undefined : 2} />
      )}
    </span>
  );
}
