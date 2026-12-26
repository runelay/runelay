import type { CatalogArtwork } from "@runelay/shared";
import { useState } from "react";
import { MonogramTile } from "@/components/ui/display/monogram-tile";
import { cn } from "@/lib/utils";
import { FULL_BLEED_ICONS, MONOCHROME_BRANDS, SIMPLE_ICONS_URL } from "@/modules/catalog/constants/catalog.constants";

interface ConnectorIconProps {
  name: string;
  icon: string | null;
  artwork?: CatalogArtwork | null;
  size?: "sm" | "md" | "lg";
}

const SIZES = {
  sm: { tile: "size-5 rounded-[5px]", image: "size-3", monogram: "size-5 rounded-[5px] text-[10px]" },
  md: { tile: "size-9 rounded-lg", image: "size-[18px]", monogram: "size-9" },
  lg: { tile: "size-12 rounded-xl", image: "size-7", monogram: "size-12 rounded-xl text-[16px]" },
};

const artworkOf = (icon: string | null): CatalogArtwork | null => {
  if (!icon) return null;
  if (FULL_BLEED_ICONS.has(icon)) return { light: icon, dark: icon, style: "tile" };
  if (icon.startsWith("/")) return { light: icon, dark: icon, style: "silhouette" };
  if (icon.startsWith("https://")) return { light: icon, dark: icon, style: "mark" };
  const url = `${SIMPLE_ICONS_URL}/${icon}`;
  if (!MONOCHROME_BRANDS.has(icon)) return { light: url, dark: url, style: "mark" };
  return { light: `${url}/111111`, dark: `${url}/eeeeee`, style: "mark" };
};

export function ConnectorIcon({ name, icon, artwork, size = "md" }: ConnectorIconProps) {
  const [failed, setFailed] = useState<string | null>(null);
  const sizes = SIZES[size];
  const art = artwork ?? artworkOf(icon);

  if (!art || failed === art.light) return <MonogramTile label={name} className={sizes.monogram} />;

  const tile = art.style === "tile";
  const image = cn(
    tile ? "size-full object-cover" : cn("object-contain", sizes.image),
    art.style === "silhouette" && "brightness-0 dark:invert",
  );
  const shared = {
    alt: "",
    loading: "lazy",
    decoding: "async",
    referrerPolicy: "no-referrer",
    onError: () => setFailed(art.light),
  } as const;

  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center overflow-hidden", !tile && "bg-muted", sizes.tile)}
    >
      {art.light === art.dark ? (
        <img {...shared} src={art.light} alt="" className={image} />
      ) : (
        <>
          <img {...shared} src={art.light} alt="" className={cn(image, "dark:hidden")} />
          <img {...shared} src={art.dark} alt="" className={cn(image, "hidden dark:block")} />
        </>
      )}
    </span>
  );
}
