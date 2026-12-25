import type { SecretView, UpdateSecretInput } from "@runelay/shared";
import { useId } from "react";
import { Button } from "@/components/ui/action/button";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { useSecretActions } from "@/modules/secrets/hooks/use-secret-actions";
import { SecretForm, type SecretFormValues } from "./secret-form";

interface SecretEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  secret: SecretView;
}

export function SecretEditDialog({ open, onOpenChange, secret }: SecretEditDialogProps) {
  const t = useT();
  const id = useId();
  const { update } = useSecretActions(secret.id);

  const save = ({ name, value, fields }: SecretFormValues) => {
    const sameFields =
      fields?.length === secret.fieldNames?.length && fields?.every((field) => field.value === undefined);
    const input: UpdateSecretInput = {
      ...(name !== secret.name && { name }),
      ...(value && { value }),
      ...(fields && !sameFields && { fields }),
    };
    if (Object.keys(input).length === 0) {
      onOpenChange(false);
      return;
    }
    update.mutate({ secret, input }, { onSuccess: () => onOpenChange(false) });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("secrets.form.editTitle", { name: secret.name })}
      description={t("secrets.form.editDescription")}
      contentClassName="sm:max-w-lg"
      footer={
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="glass" onClick={() => onOpenChange(false)} className="h-11 sm:h-8">
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form={id} loading={update.isPending} className="h-11 sm:h-8">
            {t("secrets.form.submit")}
          </Button>
        </div>
      }
    >
      <SecretForm id={id} type={secret.type} secret={secret} onSubmit={save} />
    </Dialog>
  );
}
