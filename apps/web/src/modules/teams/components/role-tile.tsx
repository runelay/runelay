import type { RoleColor, RoleIcon } from "@runelay/shared";
import { GlassTile, type GlassTileSize } from "@/components/ui/display/glass-tile";
import { ROLE_ICON_GLYPH } from "@/modules/teams/constants/role-appearance.constants";

interface RoleTileProps {
  icon: RoleIcon;
  color: RoleColor;
  size?: GlassTileSize;
}

export function RoleTile({ icon, color, size = "sm" }: RoleTileProps) {
  return <GlassTile icon={ROLE_ICON_GLYPH[icon]} color={color} size={size} />;
}
