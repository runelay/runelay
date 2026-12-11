import { useQuery } from "@tanstack/react-query";
import { Switch } from "@/components/ui/form/switch";
import { useT } from "@/lib/i18n";
import { telemetryQuery, versionQuery } from "@/modules/system/api/system.api";
import { useUpdateTelemetry } from "@/modules/system/hooks/use-update-telemetry";
import { SettingsRow } from "./settings-row";

export function TelemetrySetting() {
  const t = useT();
  const { data: version } = useQuery(versionQuery);
  const selfHosted = version?.cloud === false;
  const { data: telemetry } = useQuery({ ...telemetryQuery, enabled: selfHosted });
  const update = useUpdateTelemetry();

  if (!selfHosted || !telemetry) return null;

  const disabledReason = telemetry.forcedOff
    ? t("settings.server.telemetryForcedOff")
    : t("settings.server.telemetryAdminOnly");

  return (
    <SettingsRow label={t("settings.server.telemetry")} description={t("settings.server.telemetryDescription")}>
      <Switch
        checked={telemetry.enabled}
        disabled={!telemetry.canManage}
        disabledReason={telemetry.canManage ? undefined : disabledReason}
        label={telemetry.enabled ? t("settings.server.telemetryOff") : t("settings.server.telemetryOn")}
        onCheckedChange={(enabled) => update.mutate(enabled)}
      />
    </SettingsRow>
  );
}
