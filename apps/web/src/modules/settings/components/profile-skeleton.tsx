import { UserCircleIcon } from "@hugeicons/core-free-icons";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { SettingsPageSkeleton } from "./settings-page-skeleton";
import { SettingsRow } from "./settings-row";
import { SettingsSection } from "./settings-section";

export function ProfileSkeleton() {
  const t = useT();

  return (
    <SettingsPageSkeleton
      title={t("settings.pages.profile.title")}
      description={t("settings.pages.profile.description")}
    >
      <SettingsSection icon={UserCircleIcon} title={t("settings.profile.title")}>
        <div className="flex items-center gap-4">
          <Skeleton className="size-16 shrink-0 rounded-full" />
          <ButtonBone label={t("settings.profile.changePhoto")} />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[13px] font-medium">{t("settings.profile.name")}</span>
          <div className="flex min-h-8 items-center gap-2 text-[13px]">
            <TextBone className="w-40" />
            <IconBone className="ml-auto" />
          </div>
        </div>
        <SettingsRow label={t("settings.profile.email")} description={<TextBone className="w-48" />} />
      </SettingsSection>
    </SettingsPageSkeleton>
  );
}
