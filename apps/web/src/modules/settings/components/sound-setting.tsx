import { VolumeHighIcon } from "@hugeicons/core-free-icons";
import { Switch } from "@/components/ui/form/switch";
import { useT } from "@/lib/i18n";
import { setSoundEnabled, useSoundEnabled } from "@/lib/sound";
import { SettingsRow } from "./settings-row";

export function SoundSetting() {
  const soundOn = useSoundEnabled();
  const t = useT();

  return (
    <SettingsRow
      icon={VolumeHighIcon}
      color="purple"
      title={t("settings.preferences.sounds")}
      detail={t("settings.preferences.soundsDescription")}
    >
      <Switch
        checked={soundOn}
        onCheckedChange={setSoundEnabled}
        label={soundOn ? t("settings.preferences.soundsOff") : t("settings.preferences.soundsOn")}
      />
    </SettingsRow>
  );
}
