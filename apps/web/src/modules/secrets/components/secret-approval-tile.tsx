import type { SecretApproval } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { GlassTile, type GlassTileSize } from "@/components/ui/display/glass-tile";
import { UI_SPRING } from "@/components/ui/display/spring";
import { SECRET_APPROVAL_COLOR, SECRET_APPROVAL_ICON } from "@/modules/secrets/constants/secret.constants";

interface SecretApprovalTileProps {
  approval: SecretApproval;
  size?: GlassTileSize;
}

export function SecretApprovalTile({ approval, size = "md" }: SecretApprovalTileProps) {
  return (
    <span className="relative flex shrink-0">
      <AnimatePresence initial={false} mode="popLayout">
        <m.span
          key={approval}
          initial={{ opacity: 0, scale: 0.6, rotate: -12 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          exit={{ opacity: 0, scale: 0.6, rotate: 12 }}
          transition={{ ...UI_SPRING, mass: 0.7 }}
          className="flex"
        >
          <GlassTile icon={SECRET_APPROVAL_ICON[approval]} color={SECRET_APPROVAL_COLOR[approval]} size={size} />
        </m.span>
      </AnimatePresence>
    </span>
  );
}
