import { useT } from "@/lib/i18n";
import { AgentItemsSetting } from "./agent-items-setting";
import { LanguageSetting } from "./language-setting";
import { SettingsGroup } from "./settings-group";
import { SoundSetting } from "./sound-setting";
import { ThemeSetting } from "./theme-setting";

export function PreferencesSection() {
  const t = useT();
  return (
    <>
      <ThemeSetting />
      <SettingsGroup title={t("settings.preferences.languageAndSound")}>
        <LanguageSetting />
        <SoundSetting />
      </SettingsGroup>
      <AgentItemsSetting />
    </>
  );
}
