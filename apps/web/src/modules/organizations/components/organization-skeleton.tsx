import { Building03Icon, Delete02Icon } from "@hugeicons/core-free-icons";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { SettingsPageSkeleton } from "@/modules/settings/components/settings-page-skeleton";
import { SettingsRow } from "@/modules/settings/components/settings-row";
import { SettingsSection } from "@/modules/settings/components/settings-section";

export function OrganizationSkeleton() {
  const t = useT();

  return (
    <SettingsPageSkeleton
      title={t("settings.pages.organization.title")}
      description={t("settings.pages.organization.description")}
    >
      <SettingsSection icon={Building03Icon} title={t("organizations.settings.title")}>
        <div className="flex items-center gap-4">
          <Skeleton className="size-16 shrink-0 rounded-xl" />
          <ButtonBone label={t("organizations.settings.uploadLogo")} />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[13px] font-medium">{t("organizations.settings.name")}</span>
          <div className="flex min-h-8 items-center gap-2 text-[13px]">
            <TextBone className="w-40" />
            <IconBone className="ml-auto" />
          </div>
        </div>
        <SettingsRow label={t("organizations.settings.slug")} description={<TextBone className="w-28" />} />
      </SettingsSection>
      <SettingsSection icon={Delete02Icon} title={t("organizations.settings.dangerTitle")}>
        <SettingsRow label={t("organizations.settings.deleteLabel")} description={<TextBone className="w-72" />}>
          <ButtonBone label={t("organizations.settings.deleteSubmit")} className="px-3" />
        </SettingsRow>
      </SettingsSection>
    </SettingsPageSkeleton>
  );
}
