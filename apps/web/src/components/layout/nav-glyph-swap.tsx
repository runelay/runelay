import { m, useReducedMotion } from "motion/react";
import type { NavGlyph as NavGlyphData } from "./nav.types";
import { NavGlyph } from "./nav-glyph";

const CROSSFADE = { type: "spring", visualDuration: 0.15, bounce: 0 } as const;
const SWAP = { duration: 0 } as const;

interface NavGlyphSwapProps {
  icon: NavGlyphData;
  activeIcon: NavGlyphData;
  active: boolean;
  size: number;
}

export function NavGlyphSwap({ icon, activeIcon, active, size }: NavGlyphSwapProps) {
  const transition = useReducedMotion() ? SWAP : CROSSFADE;

  return [icon, activeIcon].map((glyph, index) => {
    const shown = active === (index === 1);
    return (
      <m.span
        key={shown === active ? "active" : "rest"}
        aria-hidden
        initial={false}
        animate={{ opacity: shown ? 1 : 0, scale: shown ? 1 : 0.9 }}
        transition={transition}
        className="absolute inset-0 flex items-center justify-center"
      >
        <NavGlyph icon={glyph} size={size} />
      </m.span>
    );
  });
}
