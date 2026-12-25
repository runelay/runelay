import { useQuery } from "@tanstack/react-query";
import { useT } from "@/lib/i18n";
import { desktopStartupQuery } from "@/modules/settings/api/desktop-startup.api";
import type { RunelayDesktopBridge } from "@/types/runelay-desktop";
import { StartupScene } from "./startup-scene";
import { StartupSwitch } from "./startup-switch";

interface StartupCardProps {
  bridge: RunelayDesktopBridge;
  onToggle?: (enabled: boolean) => void;
}

export function StartupCard({ bridge, onToggle }: StartupCardProps) {
  const t = useT();
  const { data } = useQuery(desktopStartupQuery(bridge));

  return (
    <div className="flex flex-col gap-3">
      {data?.local !== false && <StartupScene on={Boolean(data?.openAtLogin)} />}
      <div className="flex min-h-12 items-center gap-3 rounded-lg bg-muted/60 px-3 py-2 dark:bg-muted/40">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[13px] font-medium">{t("settings.startup.openAtLogin")}</span>
          <span className="truncate text-[12px] text-muted-foreground">
            {t("settings.startup.openAtLoginDescription")}
          </span>
        </span>
        <StartupSwitch bridge={bridge} onToggle={onToggle} />
      </div>
    </div>
  );
}
