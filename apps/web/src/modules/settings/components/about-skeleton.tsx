import { ComputerIcon, GithubIcon, SecurityCheckIcon } from "@hugeicons/core-free-icons";
import { LogoMark } from "@/components/brand/logo-mark";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { SettingsGroup } from "./settings-group";
import { SettingsPageSkeleton } from "./settings-page-skeleton";
import { SettingsRow } from "./settings-row";

const LINK_BONE = "h-11 pr-7 pl-3 sm:h-8";

export function AboutSkeleton() {
  const t = useT();

  return (
    <SettingsPageSkeleton title={t("settings.pages.about.title")} description={t("settings.pages.about.description")}>
      <SettingsGroup title={t("settings.about.version")}>
        <SettingsRow
          leading={
            <span className="flex size-13 shrink-0 items-center justify-center rounded-xl bg-app-icon shadow-sm">
              <LogoMark className="size-7" />
            </span>
          }
          title="runelay"
          detail={<TextBone className="w-14" />}
        />
      </SettingsGroup>
      <SettingsGroup title={t("settings.about.links")}>
        {!window.runelayDesktop && (
          <SettingsRow
            icon={ComputerIcon}
            color="blue"
            title={t("settings.about.desktopApp")}
            detail={t("settings.about.desktopDescription")}
          >
            <ButtonBone label={t("settings.about.download")} className={LINK_BONE} />
          </SettingsRow>
        )}
        <SettingsRow
          icon={GithubIcon}
          color="gray"
          title={t("settings.about.openSource")}
          detail={t("settings.about.starDescription")}
        >
          <ButtonBone label={t("settings.about.star")} className={LINK_BONE} />
        </SettingsRow>
        <SettingsRow
          icon={SecurityCheckIcon}
          color="green"
          title={t("settings.about.privacy")}
          detail={t("settings.about.privacyDescription")}
        >
          <ButtonBone label={t("settings.about.privacyLink")} className={LINK_BONE} />
        </SettingsRow>
      </SettingsGroup>
    </SettingsPageSkeleton>
  );
}
