import { Link } from "@tanstack/react-router";
import { m } from "motion/react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { PendingApprovalsCount } from "@/modules/approvals/components/pending-approvals-count";
import { NavGlyphSwap } from "./nav-glyph-swap";
import { NavTotal } from "./nav-total";
import type { NavLinkItem } from "./nav.types";
import { useLinkActive } from "./use-link-active";

interface PanelLinkProps {
  item: NavLinkItem;
  scope: string;
  onNavigate?: () => void;
}

export function PanelLink({ item, scope, onNavigate }: PanelLinkProps) {
  const t = useT();
  const active = useLinkActive(item.link, item.exact, item.alsoActiveOn);

  return (
    <Link
      {...item.link}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        scope === "mobile"
          ? "mobile-more-row relative"
          : "relative flex min-h-11 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors duration-200 lg:min-h-8",
        active ? "text-foreground" : "text-panel-item hover:text-foreground",
      )}
    >
      {active && (
        <m.span
          layoutId={`${scope}-panel-active`}
          transition={UI_SPRING}
          className="absolute inset-0 rounded-md bg-sidebar-active ring-1 ring-border/50"
        />
      )}
      <span
        className={cn(
          "relative size-5 shrink-0 transition-colors duration-200",
          scope === "mobile" && "size-6",
          active ? "text-foreground" : "text-muted-foreground",
        )}
      >
        <NavGlyphSwap icon={item.icon} activeIcon={item.activeIcon} active={active} size={18} />
      </span>
      <span className={scope === "mobile" ? "relative truncate" : "relative"}>{t(item.label)}</span>
      {item.showPendingApprovals && <PendingApprovalsCount />}
      {item.total && <NavTotal kind={item.total} />}
    </Link>
  );
}
