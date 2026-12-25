import { Globe02Icon } from "@hugeicons/core-free-icons";
import { CopyButton } from "@/components/ui/action/copy-button";
import { useT } from "@/lib/i18n";
import { ServerStatusRow } from "./server-status-row";
import { SettingsGroup } from "./settings-group";
import { SettingsRow } from "./settings-row";
import { TelemetrySetting } from "./telemetry-setting";

export function ServerOverviewSection() {
  const origin = window.location.origin;
  const t = useT();

  return (
    <SettingsGroup title={t("settings.server.overviewTitle")}>
      <SettingsRow icon={Globe02Icon} color="blue" title={t("settings.server.address")} detail={origin}>
        <CopyButton value={origin} label={t("settings.server.copyAddress")} />
      </SettingsRow>
      <ServerStatusRow />
      <TelemetrySetting />
    </SettingsGroup>
  );
}
