import { Delete02Icon, HashtagIcon, IdentityCardIcon, UserShield01Icon } from "@hugeicons/core-free-icons";
import { PanelOrganizationIcon } from "@/components/layout/panel-icons";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { SettingsGroup } from "@/modules/settings/components/settings-group";
import { SettingsPageSkeleton } from "@/modules/settings/components/settings-page-skeleton";
import { SettingsRow } from "@/modules/settings/components/settings-row";

export function OrganizationSkeleton() {
  const t = useT();

  return (
    <SettingsPageSkeleton
      title={t("settings.pages.organization.title")}
      description={t("settings.pages.organization.description")}
    >
      <SettingsGroup title={t("organizations.settings.logo")}>
        <SettingsRow
          leading={<Skeleton className="size-13 shrink-0 rounded-xl" />}
          title={t("organizations.settings.logoTitle")}
          detail={t("settings.profile.imageHint")}
        >
          <ButtonBone label={t("organizations.settings.uploadLogo")} className="h-11 pl-2.5 sm:h-8" />
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title={t("organizations.settings.identity")}>
        <SettingsRow icon={PanelOrganizationIcon} color="blue" title={t("organizations.settings.name")} stacked>
          <Skeleton className="h-11 w-full rounded-lg sm:h-8 sm:w-72" />
        </SettingsRow>
        <SettingsRow
          icon={HashtagIcon}
          color="gray"
          title={t("organizations.settings.slug")}
          detail={<TextBone className="w-28" />}
        />
        <SettingsRow
          icon={IdentityCardIcon}
          color="purple"
          title={t("organizations.settings.code")}
          detail={<TextBone className="w-56" />}
        />
        <SettingsRow
          icon={UserShield01Icon}
          color="green"
          title={t("organizations.settings.role")}
          detail={<TextBone className="w-16" />}
        />
      </SettingsGroup>
      <SettingsGroup title={t("organizations.settings.dangerTitle")}>
        <SettingsRow
          icon={Delete02Icon}
          color="red"
          title={t("organizations.settings.deleteLabel")}
          detail={<TextBone className="w-64" />}
        >
          <ButtonBone label={t("organizations.settings.deleteSubmit")} className="h-11 px-3 sm:h-8" />
        </SettingsRow>
      </SettingsGroup>
    </SettingsPageSkeleton>
  );
}
