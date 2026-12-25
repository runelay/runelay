import type { SecretType } from "@runelay/shared";
import { GlassTile, type GlassTileSize } from "@/components/ui/display/glass-tile";
import { SECRET_TYPE_COLOR, SECRET_TYPE_ICON } from "@/modules/secrets/constants/secret.constants";

interface SecretTypeTileProps {
  type: SecretType;
  size?: GlassTileSize;
}

export function SecretTypeTile({ type, size = "md" }: SecretTypeTileProps) {
  return <GlassTile icon={SECRET_TYPE_ICON[type]} color={SECRET_TYPE_COLOR[type]} size={size} />;
}
