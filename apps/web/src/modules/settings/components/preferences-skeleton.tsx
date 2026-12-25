import { Robot01Icon, TranslateIcon, VolumeHighIcon } from "@hugeicons/core-free-icons";
import { Skeleton } from "@/components/ui/display/skeleton";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { THEME_OPTIONS } from "@/modules/settings/constants/settings.constants";
import { SettingsGroup } from "./settings-group";
import { SettingsPageSkeleton } from "./settings-page-skeleton";
import { SettingsRow } from "./settings-row";

export function PreferencesSkeleton() {
  const t = useT();
  const select = <Skeleton className="h-11 w-full rounded-lg sm:h-8 sm:w-52" />;

  return (
    <SettingsPageSkeleton
      title={t("settings.pages.preferences.title")}
      description={t("settings.pages.preferences.description")}
    >
      <SettingsGroup title={t("settings.preferences.theme")}>
        <div className="grid grid-cols-3 gap-2.5 p-3 sm:gap-4 sm:p-4">
          {THEME_OPTIONS.map(({ value, label }) => (
            <div key={value} className="flex min-w-0 flex-col gap-2">
              <Skeleton className="aspect-[8/5] rounded-lg" />
              <span className="flex min-h-5 justify-center text-[13px]">
                <TextBone>{t(label)}</TextBone>
              </span>
            </div>
          ))}
        </div>
      </SettingsGroup>
      <SettingsGroup title={t("settings.preferences.languageAndSound")}>
        <SettingsRow
          icon={TranslateIcon}
          color="blue"
          title={t("settings.preferences.language")}
          detail={t("settings.preferences.languageDescription")}
          stacked
        >
          {select}
        </SettingsRow>
        <SettingsRow
          icon={VolumeHighIcon}
          color="purple"
          title={t("settings.preferences.sounds")}
          detail={t("settings.preferences.soundsDescription")}
        >
          <Skeleton className="h-6 w-10 rounded-full" />
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title={t("settings.preferences.agents")}>
        <SettingsRow
          icon={Robot01Icon}
          color="green"
          title={t("settings.preferences.agentItems.title")}
          detail={<TextBone>{t("settings.preferences.agentItems.privateDescription")}</TextBone>}
          stacked
        >
          {select}
        </SettingsRow>
      </SettingsGroup>
    </SettingsPageSkeleton>
  );
}
