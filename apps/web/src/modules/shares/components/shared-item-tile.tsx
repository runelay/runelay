import type { GlassTileSize } from "@/components/ui/display/glass-tile";
import { SecretTypeTile } from "@/modules/secrets/components/secret-type-tile";
import type { SharedItem } from "@/modules/shares/utils/shared-item";
import { ShareKindTile } from "./share-kind-tile";

interface SharedItemTileProps {
  item: SharedItem;
  size: GlassTileSize;
}

export function SharedItemTile({ item, size }: SharedItemTileProps) {
  return item.kind === "secret" ? (
    <SecretTypeTile type={item.payload.type} size={size} />
  ) : (
    <ShareKindTile kind={item.kind} size={size} />
  );
}
