import type { ShareKind } from "@runelay/shared";
import { GlassTile, type GlassTileSize } from "@/components/ui/display/glass-tile";
import { SHARE_KIND_COLOR, SHARE_KIND_ICON } from "@/modules/shares/constants/share-kind.constants";

interface ShareKindTileProps {
  kind: Exclude<ShareKind, "secret">;
  size: GlassTileSize;
}

export function ShareKindTile({ kind, size }: ShareKindTileProps) {
  return <GlassTile icon={SHARE_KIND_ICON[kind]} color={SHARE_KIND_COLOR[kind]} size={size} />;
}
