import { cn } from "@/lib/utils";
import { TILE_CLASS } from "./glass-tile";

interface MonogramTileProps {
  label: string;
  className?: string;
}

export function MonogramTile({ label, className }: MonogramTileProps) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-lg tile-glass text-[13px] font-semibold uppercase",
        TILE_CLASS.gray,
        className,
      )}
    >
      {label.trim().charAt(0) || "?"}
    </span>
  );
}
