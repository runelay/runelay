import type { SecretType } from "@runelay/shared";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { siteIcon } from "@/modules/secrets/utils/secret-site";
import { SecretTypeTile } from "./secret-type-tile";

const SIZES = {
  md: { tile: "rounded-md", image: "size-5" },
  lg: { tile: "rounded-xl", image: "size-8" },
  hero: { tile: "rounded-xl", image: "size-10" },
};
const PLACEHOLDER_WIDTH = 16;

interface SecretTileProps {
  type: SecretType;
  site: string | null;
  size?: keyof typeof SIZES;
}

export function SecretTile({ type, site, size = "md" }: SecretTileProps) {
  const [loaded, setLoaded] = useState<string | null>(null);
  const icon = siteIcon(site);
  const { tile, image } = SIZES[size];

  return (
    <span className="relative flex shrink-0">
      <SecretTypeTile type={type} size={size} />
      {icon && (
        <span
          aria-hidden
          className={cn(
            "absolute inset-0 flex items-center justify-center bg-(--tile-glyph) opacity-0 ring-1 ring-foreground/10 transition-opacity duration-200",
            tile,
            loaded === icon && "opacity-100",
          )}
        >
          <img
            key={icon}
            src={icon}
            alt=""
            draggable={false}
            referrerPolicy="no-referrer"
            onLoad={({ currentTarget }) => currentTarget.naturalWidth > PLACEHOLDER_WIDTH && setLoaded(icon)}
            className={cn("object-contain", image)}
          />
        </span>
      )}
    </span>
  );
}
