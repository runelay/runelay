import { Mail01Icon, UserIcon } from "@hugeicons/core-free-icons";
import { updateProfileSchema } from "@runelay/shared";
import { useSuspenseQuery } from "@tanstack/react-query";
import { UserAvatar } from "@/components/layout/user-avatar";
import { translate, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { meQuery } from "@/modules/auth/api/session.api";
import { useUpdateProfile } from "@/modules/settings/hooks/use-update-profile";
import { SettingsGroup } from "./settings-group";
import { SettingsImageRow } from "./settings-image-row";
import { SettingsRow } from "./settings-row";
import { SettingsTextRow } from "./settings-text-row";

const normalizeName = (draft: string) => updateProfileSchema.safeParse({ name: draft }).data?.name ?? null;

export function ProfileSection() {
  const t = useT();
  const {
    data: { user },
  } = useSuspenseQuery(meQuery);
  const update = useUpdateProfile();

  return (
    <>
      <SettingsGroup title={t("settings.profile.photo")}>
        <SettingsImageRow
          leading={<UserAvatar name={user.name} seed={user.id} image={user.image} className="size-13 text-lg" />}
          title={t("settings.profile.photoTitle")}
          pickLabel={t(user.image ? "settings.profile.changePhoto" : "settings.profile.uploadPhoto")}
          removeTitle={t("settings.profile.removePhotoTitle")}
          removeDescription={t("settings.profile.removePhotoDescription")}
          present={Boolean(user.image)}
          busy={update.isPending}
          onPick={(image) =>
            update.mutate({ image }, { onSuccess: () => toast(translate("settings.profile.photoUpdated")) })
          }
          onRemove={() =>
            update.mutate({ image: null }, { onSuccess: () => toast(translate("settings.profile.photoRemoved")) })
          }
        />
      </SettingsGroup>
      <SettingsGroup title={t("settings.profile.account")}>
        <SettingsTextRow
          key={user.id}
          icon={UserIcon}
          color="blue"
          label={t("settings.profile.name")}
          value={user.name}
          normalize={normalizeName}
          onSave={(name) =>
            update.mutate({ name }, { onSuccess: () => toast(translate("settings.profile.nameSaved")) })
          }
        />
        <SettingsRow icon={Mail01Icon} color="gray" title={t("settings.profile.email")} detail={user.email} />
      </SettingsGroup>
    </>
  );
}
