import { useState } from "react";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { PasswordIcon } from "@/modules/protection/constants/protection-icons";
import { SettingsAction } from "@/modules/settings/components/settings-action";
import { SettingsGroup } from "@/modules/settings/components/settings-group";
import { SettingsRow } from "@/modules/settings/components/settings-row";
import { PasswordForm } from "./password-form";

export function PasswordSection() {
  const t = useT();
  const [open, setOpen] = useState(false);

  return (
    <SettingsGroup title={t("protection.password.group")}>
      <SettingsRow icon={PasswordIcon} color="blue" title={t("protection.password.title")}>
        <Dialog
          open={open}
          onOpenChange={setOpen}
          trigger={<SettingsAction>{t("protection.password.action")}</SettingsAction>}
          title={t("protection.password.action")}
          description={t("protection.password.description")}
          contentClassName="sm:max-w-sm"
        >
          <PasswordForm onChanged={() => setOpen(false)} />
        </Dialog>
      </SettingsRow>
    </SettingsGroup>
  );
}
