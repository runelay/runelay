import { Activity01Icon, Menu01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { LogoMark } from "@/components/brand/logo-mark";
import { Button } from "@/components/ui/action/button";
import { IconAction } from "@/components/ui/action/icon-action";
import { Popover } from "@/components/ui/overlay/popover";
import { useT } from "@/lib/i18n";
import { MemoryHealthCard } from "@/modules/memory/components/memory-health-card";
import { useActiveMemoryFolder } from "@/modules/memory/hooks/use-active-memory-folder";

function MemoryHealthMenu() {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      fitViewport
      className="mobile-menu w-80 rounded-2xl border-0 p-1"
      trigger={
        <Button variant="ghost" size="icon" className="-my-1.5 size-11" aria-label={t("memory.health.title")}>
          <HugeiconsIcon icon={Activity01Icon} aria-hidden size={16} strokeWidth={1.6} />
        </Button>
      }
    >
      <MemoryHealthCard />
    </Popover>
  );
}

interface MobileTopBarProps {
  mobile: boolean;
  onMenu?: () => void;
  onSearch: () => void;
}

export function MobileTopBar({ mobile, onMenu, onSearch }: MobileTopBarProps) {
  const { onMemory } = useActiveMemoryFolder();
  const t = useT();

  return (
    <div className="sticky top-0 z-30 bg-sidebar/90 backdrop-blur-md lg:hidden">
      <div aria-hidden className="mac-window:compact-titlebar" />
      <div className="flex items-center gap-2 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
        {onMenu && <IconAction icon={Menu01Icon} label={t("layout.shell.openMenu")} onClick={onMenu} />}
        <Link
          to="/overview"
          className="relative flex items-center gap-2 text-[15px] font-semibold tracking-[-0.02em] before:absolute before:inset-x-0 before:-inset-y-2"
        >
          <span className="flex size-7 items-center justify-center rounded-md bg-app-icon shadow-xs">
            <LogoMark className="size-4" />
          </span>
          runelay
        </Link>
        <div className="ml-auto flex">
          {mobile && onMemory && <MemoryHealthMenu />}
          <IconAction
            icon={Search01Icon}
            label={t("layout.shell.search")}
            onClick={onSearch}
            className={onMenu ? undefined : "-my-1.5 size-11"}
          />
        </div>
      </div>
    </div>
  );
}
