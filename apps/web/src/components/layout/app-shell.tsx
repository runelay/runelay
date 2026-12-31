import { useSuspenseQuery } from "@tanstack/react-query";
import { m } from "motion/react";
import { useCallback, useState } from "react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { Sheet } from "@/components/ui/overlay/sheet";
import { useT } from "@/lib/i18n";
import { readStorage, writeStorage } from "@/lib/storage";
import { meQuery } from "@/modules/auth/api/session.api";
import { ProtectionDialogs } from "@/modules/protection/components/protection-dialogs";
import { ProtectionIsland } from "@/modules/protection/components/protection-island";
import { CommandDialog } from "@/modules/search/components/command-dialog";
import { SetupCelebrationDialog } from "@/modules/setup/components/setup-celebration-dialog";
import { AppContent } from "./app-content";
import { IconRail } from "./icon-rail";
import { MobileTopBar } from "./mobile-top-bar";
import { useMobileWeb } from "./mobile-viewport";
import { COLLAPSED_GAP, COLLAPSED_KEY, PANEL_WIDTH } from "./panel.constants";
import { SidePanel } from "./side-panel";

export function AppShell() {
  const t = useT();
  const { data: me } = useSuspenseQuery(meQuery);
  const [collapsed, setCollapsed] = useState(() => readStorage(COLLAPSED_KEY) === "true");
  const mobile = useMobileWeb();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searching, setSearching] = useState(false);

  const changeCollapsed = (next: boolean) => {
    setCollapsed(next);
    writeStorage(COLLAPSED_KEY, next ? "true" : null);
  };

  const listenShortcut = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const open = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      setSearching(true);
    };
    window.addEventListener("keydown", open);
    return () => window.removeEventListener("keydown", open);
  }, []);

  return (
    <div
      ref={listenShortcut}
      className="flex min-h-dvh flex-col bg-panel lg:flex-row mac-window:lg:h-dvh mac-window:lg:overflow-hidden"
    >
      <IconRail
        user={me.user}
        collapsed={collapsed}
        onExpand={() => changeCollapsed(false)}
        onSearch={() => setSearching(true)}
      />

      <m.aside
        initial={false}
        animate={
          collapsed
            ? { width: COLLAPSED_GAP, opacity: 0, transitionEnd: { visibility: "hidden" } }
            : { width: PANEL_WIDTH, opacity: 1, visibility: "visible" }
        }
        transition={UI_SPRING}
        aria-hidden={collapsed || undefined}
        inert={collapsed || undefined}
        className="sticky top-0 hidden h-dvh shrink-0 overflow-hidden lg:block"
      >
        <div style={{ width: PANEL_WIDTH }} className="flex h-full flex-col">
          <div aria-hidden className="hidden h-9 shrink-0 [-webkit-app-region:drag] mac-window:block" />
          <div className="min-h-0 flex-1 mac-window:mb-2 mac-window:overflow-hidden mac-window:rounded-l-xl">
            <SidePanel scope="desktop" onCollapse={() => changeCollapsed(true)} />
          </div>
        </div>
      </m.aside>

      <div
        aria-hidden
        className="fixed inset-x-0 top-0 z-10 hidden h-9 [-webkit-app-region:drag] mac-window:lg:block"
      />

      <MobileTopBar
        mobile={mobile}
        onMenu={window.runelayDesktop ? () => setDrawerOpen(true) : undefined}
        onSearch={() => setSearching(true)}
      />

      <AppContent mobile={mobile} collapsed={collapsed} organizationId={me.organization.id}>
        <ProtectionIsland />
      </AppContent>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen} title={t("layout.shell.menu")} side="left" hideHeader>
        <div aria-hidden className="mac-window:compact-titlebar" />
        <SidePanel scope="drawer" onNavigate={() => setDrawerOpen(false)} />
      </Sheet>

      <ProtectionDialogs />
      <CommandDialog open={searching} onOpenChange={setSearching} />
      <SetupCelebrationDialog key={me.organization.id} organizationId={me.organization.id} />
    </div>
  );
}
