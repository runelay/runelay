import { type ProtectionView, RECOVERY_CODE_COUNT, type TotpSetupView } from "@runelay/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { AuthenticatorIcon, RecoveryKeyIcon } from "@/modules/protection/constants/protection-icons";
import { useProtectionActions } from "@/modules/protection/hooks/use-protection-actions";
import { SettingsAction } from "@/modules/settings/components/settings-action";
import { SettingsConfirm } from "@/modules/settings/components/settings-confirm";
import { SettingsGroup } from "@/modules/settings/components/settings-group";
import { SettingsRow } from "@/modules/settings/components/settings-row";
import { RecoveryCodes } from "./recovery-codes";
import { TotpForm } from "./totp-form";

export function MethodSection({ methods, devices, recoveryLeft }: ProtectionView) {
  const t = useT();
  const queryClient = useQueryClient();
  const [setup, setSetup] = useState<TotpSetupView | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const { totp, removeTotp, renew } = useProtectionActions({ onTotp: setSetup, onCodes: setCodes });

  const confirmTotp = () => {
    setSetup(null);
    void queryClient.invalidateQueries({ queryKey: ["protection"] });
    toast(t("protection.methods.replaced"));
  };

  return (
    <SettingsGroup title={t("protection.methods.title")}>
      <SettingsRow
        icon={AuthenticatorIcon}
        color="purple"
        title={t("protection.methods.totp")}
        detail={t("protection.methods.totpHint")}
      >
        {methods.includes("totp") && devices.length > 0 && (
          <SettingsConfirm
            label={t("protection.methods.remove")}
            title={t("protection.methods.removeTitle")}
            description={t("protection.methods.removeDescription")}
            loading={removeTotp.isPending}
            onConfirm={() => removeTotp.mutate()}
          />
        )}
        <SettingsAction loading={totp.isPending} onClick={() => totp.mutate()}>
          {t(methods.includes("totp") ? "protection.methods.replace" : "protection.methods.add")}
        </SettingsAction>
        <Dialog
          open={setup !== null}
          onOpenChange={(open) => !open && setSetup(null)}
          title={t("protection.setup.totpTitle")}
          description={t("protection.setup.totpDescription")}
          contentClassName="sm:max-w-sm"
        >
          {setup && <TotpForm totp={setup} onConfirmed={confirmTotp} />}
        </Dialog>
      </SettingsRow>
      <SettingsRow
        icon={RecoveryKeyIcon}
        color="yellow"
        title={t("protection.methods.recovery")}
        detail={t("protection.methods.recoveryLeft", { count: recoveryLeft, total: RECOVERY_CODE_COUNT })}
      >
        <SettingsConfirm
          label={t("protection.methods.renew")}
          title={t("protection.methods.renewTitle")}
          description={t("protection.methods.renewDescription")}
          loading={renew.isPending}
          onConfirm={() => renew.mutate()}
        />
        <Dialog
          open={codes !== null}
          onOpenChange={() => undefined}
          hideClose
          title={t("protection.setup.recoveryTitle")}
          description={t("protection.setup.recoveryDescription")}
          contentClassName="sm:max-w-sm"
        >
          {codes && <RecoveryCodes codes={codes} onSaved={() => setCodes(null)} />}
        </Dialog>
      </SettingsRow>
    </SettingsGroup>
  );
}
