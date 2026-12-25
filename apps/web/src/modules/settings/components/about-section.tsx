import { ComputerIcon, GithubIcon, SecurityCheckIcon } from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { LogoMark } from "@/components/brand/logo-mark";
import { Skeleton } from "@/components/ui/display/skeleton";
import { useT } from "@/lib/i18n";
import { REPOSITORY_URL } from "@/modules/settings/constants/settings.constants";
import { DESKTOP_DOWNLOAD_URL, versionQuery } from "@/modules/system/api/system.api";
import { ExternalLinkButton } from "./external-link-button";
import { SettingsGroup } from "./settings-group";
import { SettingsRow } from "./settings-row";

export function AboutSection() {
  const { data: version } = useQuery(versionQuery);
  const t = useT();

  return (
    <>
      <SettingsGroup title={t("settings.about.version")}>
        <SettingsRow
          leading={
            <span className="flex size-13 shrink-0 items-center justify-center rounded-xl bg-app-icon shadow-sm">
              <LogoMark className="size-7" />
            </span>
          }
          title="runelay"
          detail={
            version ? <span className="tabular-nums">v{version.current}</span> : <Skeleton className="mt-1 h-3 w-14" />
          }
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
            <ExternalLinkButton href={DESKTOP_DOWNLOAD_URL}>{t("settings.about.download")}</ExternalLinkButton>
          </SettingsRow>
        )}
        <SettingsRow
          icon={GithubIcon}
          color="gray"
          title={t("settings.about.openSource")}
          detail={t("settings.about.starDescription")}
        >
          <ExternalLinkButton href={REPOSITORY_URL}>{t("settings.about.star")}</ExternalLinkButton>
        </SettingsRow>
        <SettingsRow
          icon={SecurityCheckIcon}
          color="green"
          title={t("settings.about.privacy")}
          detail={t("settings.about.privacyDescription")}
        >
          <ExternalLinkButton href={t("settings.about.privacyUrl")}>
            {t("settings.about.privacyLink")}
          </ExternalLinkButton>
        </SettingsRow>
      </SettingsGroup>
    </>
  );
}
