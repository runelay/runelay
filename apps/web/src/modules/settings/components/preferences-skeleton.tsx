import { SlidersHorizontalIcon } from "@hugeicons/core-free-icons";
import { SegmentedBone } from "@/components/ui/display/segmented-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { LOCALES, useT } from "@/lib/i18n";
import { THEME_OPTIONS } from "@/modules/settings/constants/settings.constants";
import { SettingsPageSkeleton } from "./settings-page-skeleton";
import { SettingsRow } from "./settings-row";
import { SettingsSection } from "./settings-section";

export function PreferencesSkeleton() {
  const t = useT();

  return (
    <SettingsPageSkeleton
      title={t("settings.pages.preferences.title")}
      description={t("settings.pages.preferences.description")}
    >
      <SettingsSection icon={SlidersHorizontalIcon} title={t("settings.preferences.title")}>
        <SettingsRow label={t("settings.preferences.sounds")} description={t("settings.preferences.soundsDescription")}>
          <Skeleton className="h-6 w-10 rounded-full" />
        </SettingsRow>
        <SettingsRow label={t("settings.preferences.theme")}>
          <SegmentedBone icons labels={THEME_OPTIONS.map((option) => t(option.label))} />
        </SettingsRow>
        <SettingsRow label={t("settings.preferences.language")}>
          <SegmentedBone icons labels={LOCALES.map((locale) => t(`common.languages.${locale}`))} />
        </SettingsRow>
      </SettingsSection>
    </SettingsPageSkeleton>
  );
}
