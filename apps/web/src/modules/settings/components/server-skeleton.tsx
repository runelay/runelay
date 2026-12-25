import { Globe02Icon, Link01Icon, Pulse01Icon } from "@hugeicons/core-free-icons";
import { PanelSetupIcon } from "@/components/layout/panel-icons";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { SettingsGroup } from "./settings-group";
import { SettingsPageSkeleton } from "./settings-page-skeleton";
import { SettingsRow } from "./settings-row";

export function ServerSkeleton() {
  const t = useT();

  return (
    <SettingsPageSkeleton title={t("settings.pages.server.title")} description={t("settings.pages.server.description")}>
      <SettingsGroup title={t("settings.server.overviewTitle")}>
        <SettingsRow
          icon={Globe02Icon}
          color="blue"
          title={t("settings.server.address")}
          detail={window.location.origin}
        >
          <IconBone />
        </SettingsRow>
        <SettingsRow
          icon={Pulse01Icon}
          color="green"
          title={t("settings.server.status")}
          detail={<TextBone className="w-40" />}
        >
          <TextBone className="w-16 text-[13px]" />
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title={t("settings.agents.title")}>
        <SettingsRow
          icon={Link01Icon}
          color="purple"
          title={t("settings.endpoint.label")}
          detail={<TextBone className="w-56 text-[11.5px]" />}
        >
          <IconBone />
        </SettingsRow>
        <SettingsRow
          icon={PanelSetupIcon}
          color="gray"
          title={t("settings.agents.connect")}
          detail={t("settings.agents.hint")}
        >
          <ButtonBone label={t("settings.agents.setup")} className="h-11 pl-2.5 sm:h-8" />
        </SettingsRow>
      </SettingsGroup>
    </SettingsPageSkeleton>
  );
}
