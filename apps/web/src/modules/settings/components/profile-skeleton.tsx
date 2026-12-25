import { Mail01Icon, UserIcon } from "@hugeicons/core-free-icons";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { SettingsGroup } from "./settings-group";
import { SettingsPageSkeleton } from "./settings-page-skeleton";
import { SettingsRow } from "./settings-row";

export function ProfileSkeleton() {
  const t = useT();

  return (
    <SettingsPageSkeleton
      title={t("settings.pages.profile.title")}
      description={t("settings.pages.profile.description")}
    >
      <SettingsGroup title={t("settings.profile.photo")}>
        <SettingsRow
          leading={<Skeleton className="size-13 shrink-0 rounded-full" />}
          title={t("settings.profile.photoTitle")}
          detail={t("settings.profile.imageHint")}
        >
          <ButtonBone label={t("settings.profile.changePhoto")} className="h-11 pl-2.5 sm:h-8" />
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title={t("settings.profile.account")}>
        <SettingsRow icon={UserIcon} color="blue" title={t("settings.profile.name")} stacked>
          <Skeleton className="h-11 w-full rounded-lg sm:h-8 sm:w-72" />
        </SettingsRow>
        <SettingsRow
          icon={Mail01Icon}
          color="gray"
          title={t("settings.profile.email")}
          detail={<TextBone className="w-48" />}
        />
      </SettingsGroup>
    </SettingsPageSkeleton>
  );
}
