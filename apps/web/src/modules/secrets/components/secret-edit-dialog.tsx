import type { SecretVaultView, SecretView, UpdateSecretInput } from "@runelay/shared";
import { useId, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { useDraftGuard } from "@/modules/drafts/hooks/use-draft-guard";
import { isNameTaken, useSecretActions } from "@/modules/secrets/hooks/use-secret-actions";
import { isDraftChanged, type SecretDraft, storedSecretDraft } from "@/modules/secrets/utils/secret-draft";
import { SecretDraftDialog } from "./secret-draft-dialog";
import { SecretForm, type SecretFormValues } from "./secret-form";

interface EditSession {
  initial: SecretDraft;
  draft: SecretDraft;
}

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
  const [session, setSession] = useState<EditSession | null>(null);
  const changed = open && session !== null && isDraftChanged(session.draft, session.initial);

  const close = () => {
    setSession(null);
    onOpenChange(false);
  };
  const guard = useDraftGuard(changed ? session.draft : null, close);

  if (open && !session) {
    const initial = storedSecretDraft(secret);
    setSession({ initial, draft: initial });
  }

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
      close();
      return;
    }
    update.mutate({ secret, input }, { onSuccess: close });
  };

  const card = secret.type === "card";
  const takenName = isNameTaken(update.error) ? update.variables?.input.name : undefined;

  const changeOpen = (next: boolean) => {
    if (next) {
      onOpenChange(true);
      return;
    }
    if (!update.isPending) guard.ask(changed, close);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={changeOpen}
      title={t(card ? "secrets.form.editCard" : "secrets.form.editTitle")}
      hideHeader={!card}
      contentClassName="gap-3 border-0 p-4 panel-lit sm:max-w-100"
      bodyClassName="-mx-4 px-4"
      footer={
        <div className="flex gap-2">
          <Button
            variant="glass"
            onClick={() => guard.ask(changed, close)}
            disabled={update.isPending}
            className="h-11 px-4.5 text-sm sm:h-10"
          >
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
      {session && (
        <SecretForm
          id={id}
          type={secret.type}
          secret={secret}
          draft={session.draft}
          vaults={vaults}
          takenName={takenName}
          pending={update.isPending}
          onDraftChange={(change) => setSession((current) => current && { ...current, draft: change(current.draft) })}
          onSubmit={save}
        />
      )}
      <SecretDraftDialog guard={guard} />
    </Dialog>
  );
}
