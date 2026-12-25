import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { SettingsPageSkeleton } from "./settings-page-skeleton";
import { SettingsRow } from "./settings-row";
import { SettingsSection } from "./settings-section";

export function AboutSkeleton() {
  const t = useT();

  return (
    <SettingsPageSkeleton title={t("settings.pages.about.title")} description={t("settings.pages.about.description")}>
      <SettingsSection icon={InformationCircleIcon} title={t("settings.about.title")}>
        <SettingsRow label={t("settings.about.version")}>
          <TextBone className="w-24 text-[13px]" />
        </SettingsRow>
        {!window.runelayDesktop && (
          <SettingsRow label={t("settings.about.desktopApp")} description={t("settings.about.desktopDescription")}>
            <ButtonBone label={t("settings.about.download")} className="pr-7" />
          </SettingsRow>
        )}
        <SettingsRow label={t("settings.about.openSource")} description={t("settings.about.starDescription")}>
          <ButtonBone label={t("settings.about.star")} className="pl-12 pr-7" />
        </SettingsRow>
        <SettingsRow label={t("settings.about.privacy")} description={t("settings.about.privacyDescription")}>
          <ButtonBone label={t("settings.about.privacyLink")} className="pr-7" />
        </SettingsRow>
      </SettingsSection>
    </SettingsPageSkeleton>
  );
}
