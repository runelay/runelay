import { Skeleton } from "@/components/ui/display/skeleton";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { SecretBox } from "@/modules/secrets/components/secret-box";
import { SettingsGroup } from "@/modules/settings/components/settings-group";
import { SettingsPageSkeleton } from "@/modules/settings/components/settings-page-skeleton";
import { SettingsRow } from "@/modules/settings/components/settings-row";

export function SecuritySkeleton() {
  const t = useT();

  return (
    <SettingsPageSkeleton title={t("protection.title")} description={t("protection.description")}>
      <SecretBox>
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
          <Skeleton className="size-13 shrink-0 rounded-xl" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <TextBone className="w-40 text-[15px]" />
            <TextBone className="w-72 text-[13px]" />
          </div>
          <Skeleton className="h-11 w-24 rounded-lg sm:h-8" />
        </div>
      </SecretBox>
      <SettingsGroup title={t("protection.sessions.title")}>
        <SettingsRow
          leading={<Skeleton className="size-7.5 shrink-0 rounded-md" />}
          title={<TextBone className="w-32" />}
          detail={<TextBone className="w-44" />}
        />
      </SettingsGroup>
    </SettingsPageSkeleton>
  );
}
