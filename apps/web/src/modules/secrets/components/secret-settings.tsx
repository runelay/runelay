import { HourglassIcon, LockIcon, RoboticIcon, UnfoldMoreIcon } from "@hugeicons/core-free-icons";
import { SECRET_APPROVALS, type SecretApproval, type SecretVaultView } from "@runelay/shared";
import { OptionRow } from "@/components/ui/form/option-row";
import { Select } from "@/components/ui/form/select";
import { useT } from "@/lib/i18n";
import { ROW_SELECT } from "@/modules/secrets/constants/secret.constants";
import { ApiKeyPicker, type PickedApiKey } from "./api-key-picker";
import { SecretVaultPicker } from "./secret-vault-picker";

interface SecretSettingsProps {
  vaults: SecretVaultView[];
  vaultId: string | null;
  approval: SecretApproval;
  apiKeys: PickedApiKey[];
  onVaultChange: (vaultId: string | null) => void;
  onApprovalChange: (approval: SecretApproval) => void;
  onApiKeyToggle: (apiKey: PickedApiKey, checked: boolean) => void;
}

export function SecretSettings({
  vaults,
  vaultId,
  approval,
  apiKeys,
  onVaultChange,
  onApprovalChange,
  onApiKeyToggle,
}: SecretSettingsProps) {
  const t = useT();

  return (
    <div className="rounded-xl bg-foreground/[0.04] [&>*+*]:hairline-t">
      <OptionRow icon={LockIcon} label={t("secrets.vaults.field")}>
        <SecretVaultPicker vaults={vaults} value={vaultId} onChange={onVaultChange} />
      </OptionRow>
      <OptionRow icon={HourglassIcon} label={t("secrets.detail.approval")}>
        <Select
          label={`${t("secrets.detail.approval")}: ${t(`secrets.form.approvalOptions.${approval}`)}`}
          value={approval}
          onChange={onApprovalChange}
          align="end"
          indicator={UnfoldMoreIcon}
          options={SECRET_APPROVALS.map((mode) => ({
            value: mode,
            label: t(`secrets.form.approvalOptions.${mode}`),
            description: t(`secrets.form.approvalHints.${mode}`),
          }))}
          className={ROW_SELECT}
          menuClassName="w-72"
        />
      </OptionRow>
      <OptionRow icon={RoboticIcon} label={t("secrets.form.agents")}>
        <ApiKeyPicker value={apiKeys} onToggle={onApiKeyToggle} />
      </OptionRow>
    </div>
  );
}
