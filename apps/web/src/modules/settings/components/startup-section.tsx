import { PowerServiceIcon } from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { m, useReducedMotion } from "motion/react";
import { UI_REDUCED_MOTION, UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { desktopStartupQuery } from "@/modules/settings/api/desktop-startup.api";
import type { RunelayDesktopBridge } from "@/types/runelay-desktop";
import { SettingsGroup } from "./settings-group";
import { SettingsRow } from "./settings-row";
import { StartupScene } from "./startup-scene";
import { StartupSwitch } from "./startup-switch";

interface StartupSectionProps {
  bridge: RunelayDesktopBridge;
}

export function StartupSection({ bridge }: StartupSectionProps) {
  const t = useT();
  const reducedMotion = useReducedMotion();
  const { data } = useQuery(desktopStartupQuery(bridge));

  if (!data?.supported) return null;

  return (
    <m.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reducedMotion ? UI_REDUCED_MOTION : UI_SPRING}
    >
      <SettingsGroup title={t("settings.startup.title")}>
        {data.local !== false && (
          <div className="p-3.5">
            <StartupScene on={data.openAtLogin} />
          </div>
        )}
        <SettingsRow
          icon={PowerServiceIcon}
          color="green"
          title={t("settings.startup.openAtLogin")}
          detail={t("settings.startup.openAtLoginDescription")}
        >
          <StartupSwitch bridge={bridge} />
        </SettingsRow>
      </SettingsGroup>
    </m.div>
  );
}
