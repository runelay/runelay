import { TranslateIcon } from "@hugeicons/core-free-icons";
import { FlagBr } from "@/components/ui/display/flag-br";
import { FlagCn } from "@/components/ui/display/flag-cn";
import { FlagUs } from "@/components/ui/display/flag-us";
import { Select } from "@/components/ui/form/select";
import { LOCALES, type Locale, setLocale, useT } from "@/lib/i18n";
import { SettingsRow } from "./settings-row";

const FLAGS: Record<Locale, typeof FlagBr> = { "pt-BR": FlagBr, en: FlagUs, "zh-CN": FlagCn };

export function LanguageSetting() {
  const t = useT();
  const Flag = FLAGS[t.locale];

  return (
    <SettingsRow
      icon={TranslateIcon}
      color="blue"
      title={t("settings.preferences.language")}
      detail={t("settings.preferences.languageDescription")}
      stacked
    >
      <Select
        options={LOCALES.map((locale) => {
          const OptionFlag = FLAGS[locale];
          return {
            value: locale,
            label: t(`settings.preferences.languageNames.${locale}`),
            icon: <OptionFlag />,
          };
        })}
        value={t.locale}
        onChange={setLocale}
        label={t("settings.preferences.language")}
        leading={<Flag />}
        className="h-11 bg-background sm:h-8 sm:w-52"
      />
    </SettingsRow>
  );
}
