import { MoreHorizontalIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link, useLocation } from "@tanstack/react-router";
import { m, useReducedMotion } from "motion/react";
import { useCallback, useRef, useState } from "react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { Popover } from "@/components/ui/overlay/popover";
import { useT } from "@/lib/i18n";
import type { ActionTarget } from "./mobile-create-button";
import { MobileMore } from "./mobile-more";
import { mobileMenuStyle, type MobilePanel, MobileShortcuts } from "./mobile-shortcuts";
import { attachMobileViewport } from "./mobile-viewport";
import { NavGlyphSwap } from "./nav-glyph-swap";
import { MOBILE_CATEGORIES } from "./nav-items";
import { useActiveCategory } from "./use-active-category";

const TAB =
  "relative flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 rounded-full text-foreground outline-none pressable focus-visible:ring-2 focus-visible:ring-ring/30 motion-safe:transition-colors";
export function MobileNavigation({ actionRef }: { actionRef: (target: ActionTarget | null) => void }) {
  const t = useT();
  const reduced = useReducedMotion();
  const category = useActiveCategory();
  const href = useLocation({ select: (location) => location.href });
  const [panel, setPanel] = useState<{ name: MobilePanel; href: string } | null>(null);
  if (panel && panel.href !== href) setPanel(null);
  const current = panel?.href === href ? panel.name : null;
  const show = (name: MobilePanel) => setPanel({ name, href });
  const close = useCallback(() => setPanel(null), []);
  const pointerOpen = useRef(false);
  const open = current === "more";
  const index = MOBILE_CATEGORIES.indexOf(category);
  const more = open || index < 0;
  const selected = more ? MOBILE_CATEGORIES.length : index;

  return (
    <div ref={attachMobileViewport} className="mobile-navigation fixed z-35 flex items-center lg:hidden">
      <nav
        data-mobile-primary
        aria-label={t("layout.shell.categories")}
        className="mobile-glass relative grid min-w-0 flex-1 grid-cols-5 rounded-full px-0.75"
      >
        <span className="pointer-events-none absolute inset-0.75" aria-hidden>
          <m.span
            data-mobile-indicator
            initial={false}
            animate={{ x: `${selected * 100}%` }}
            transition={reduced ? { duration: 0 } : UI_SPRING}
            className="absolute inset-y-0 left-0 w-1/5 rounded-full bg-foreground/[0.12]"
          />
        </span>
        {MOBILE_CATEGORIES.map((item) => {
          const active = !more && category.id === item.id;
          return (
            <Link
              key={item.id}
              {...item.link}
              aria-label={t(item.label)}
              aria-current={category.id === item.id ? "page" : undefined}
              className={TAB}
            >
              <span className="relative size-5">
                <NavGlyphSwap icon={item.icon} activeIcon={item.activeIcon} active={active} size={20} />
              </span>
            </Link>
          );
        })}
        <Popover
          open={open}
          onOpenAutoFocus={(event) => {
            if (pointerOpen.current) event.preventDefault();
          }}
          onOpenChange={(next) => (next ? show("more") : close())}
          side="top"
          sideOffset={8}
          align="end"
          fitViewport
          className={mobileMenuStyle}
          trigger={
            <button
              type="button"
              onPointerDown={() => {
                pointerOpen.current = true;
              }}
              onKeyDown={() => {
                pointerOpen.current = false;
              }}
              aria-label={t("layout.nav.more")}
              aria-current={index < 0 ? "page" : undefined}
              className={TAB}
            >
              <HugeiconsIcon aria-hidden icon={MoreHorizontalIcon} size={20} />
            </button>
          }
        >
          <MobileMore onNavigate={close} />
        </Popover>
      </nav>
      <MobileShortcuts category={category} actionRef={actionRef} current={current} show={show} close={close} />
    </div>
  );
}
