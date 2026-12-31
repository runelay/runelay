import { Menu01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { Link } from "@tanstack/react-router";
import { LogoMark } from "@/components/brand/logo-mark";
import { IconAction } from "@/components/ui/action/icon-action";
import { useT } from "@/lib/i18n";

interface MobileTopBarProps {
  onMenu?: () => void;
  onSearch: () => void;
}

export function MobileTopBar({ onMenu, onSearch }: MobileTopBarProps) {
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
