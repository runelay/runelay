import { useT } from "@/lib/i18n";
import { UnlockedIcon } from "@/modules/protection/constants/protection-icons";
import { useProtectionActions } from "@/modules/protection/hooks/use-protection-actions";
import { SettingsConfirm } from "@/modules/settings/components/settings-confirm";
import { SettingsGroup } from "@/modules/settings/components/settings-group";
import { SettingsRow } from "@/modules/settings/components/settings-row";

export function DisableSection() {
  const t = useT();
  const { disable } = useProtectionActions();

  return (
    <SettingsGroup title={t("protection.disable.group")}>
      <SettingsRow
        icon={UnlockedIcon}
        color="gray"
        title={t("protection.disable.title")}
        detail={t("protection.disable.detail")}
      >
        <SettingsConfirm
          label={t("protection.disable.action")}
          title={t("protection.disable.confirmTitle")}
          description={t("protection.disable.confirmDescription")}
          loading={disable.isPending}
          onConfirm={() => disable.mutate()}
        />
      </SettingsRow>
    </SettingsGroup>
  );
}
