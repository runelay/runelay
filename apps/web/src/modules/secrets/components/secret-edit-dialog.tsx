import type { SecretVaultView, SecretView, UpdateSecretInput } from "@runelay/shared";
import { useId } from "react";
import { Button } from "@/components/ui/action/button";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { isNameTaken, useSecretActions } from "@/modules/secrets/hooks/use-secret-actions";
import { SecretForm, type SecretFormValues } from "./secret-form";

interface SecretEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  secret: SecretView;
  vaults: SecretVaultView[];
}

export function SecretEditDialog({ open, onOpenChange, secret, vaults }: SecretEditDialogProps) {
  const t = useT();
  const id = useId();
  const { update } = useSecretActions(secret.id);

  const save = ({ name, value, fields, vaultId, approval, apiKeyIds }: SecretFormValues) => {
    const sameFields =
      fields?.length === secret.fieldNames?.length && fields?.every((field) => field.value === undefined);
    const sameKeys =
      apiKeyIds.length === secret.apiKeyIds.length && apiKeyIds.every((keyId) => secret.apiKeyIds.includes(keyId));
    const input: UpdateSecretInput = {
      ...(name !== secret.name && { name }),
      ...(value && { value }),
      ...(fields && !sameFields && { fields }),
      ...(vaultId !== secret.vaultId && { vaultId }),
      ...(approval !== secret.approval && { approval }),
      ...(!sameKeys && { apiKeyIds }),
    };
    if (Object.keys(input).length === 0) {
      onOpenChange(false);
      return;
    }
    update.mutate({ secret, input }, { onSuccess: () => onOpenChange(false) });
  };

  const card = secret.type === "card";
  const takenName = isNameTaken(update.error) ? update.variables?.input.name : undefined;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t(card ? "secrets.form.editCard" : "secrets.form.editTitle")}
      hideHeader={!card}
      contentClassName="gap-3 border-0 p-4 panel-lit sm:max-w-100"
      bodyClassName="-mx-4 px-4"
      footer={
        <div className="flex gap-2">
          <Button variant="glass" onClick={() => onOpenChange(false)} className="h-11 px-4.5 text-sm sm:h-10">
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form={id}
            loading={update.isPending}
            className="h-11 flex-1 text-sm font-semibold sm:h-10"
          >
            {t("secrets.form.submit")}
          </Button>
        </div>
      }
    >
      <SecretForm id={id} type={secret.type} secret={secret} vaults={vaults} takenName={takenName} onSubmit={save} />
    </Dialog>
  );
}
