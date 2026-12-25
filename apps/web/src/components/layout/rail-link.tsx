import { Link } from "@tanstack/react-router";
import { m } from "motion/react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { Tooltip } from "@/components/ui/overlay/tooltip";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { NavCategory } from "./nav.types";
import { NavGlyphSwap } from "./nav-glyph-swap";
import { RAIL_TARGET } from "./rail-target";

interface RailLinkProps {
  category: NavCategory;
  active: boolean;
}

export function RailLink({ category, active }: RailLinkProps) {
  const t = useT();

  return (
    <Tooltip content={t(category.label)} side="right" hideArrow>
      <Link
        {...category.link}
        aria-label={t(category.label)}
        aria-current={active ? "page" : undefined}
        className={cn(
          RAIL_TARGET,
          "flex items-center justify-center transition-colors duration-200 pressable",
          active ? "text-foreground" : "text-muted-foreground hover:text-foreground/80",
        )}
      >
        {active && (
          <m.span
            layoutId="rail-active"
            transition={UI_SPRING}
            className="absolute inset-0 rounded-[10px] bg-sidebar-active ring-1 ring-border/70"
          />
        )}
        <NavGlyphSwap icon={category.icon} activeIcon={category.activeIcon} active={active} size={20} />
      </Link>
    </Tooltip>
  );
}
