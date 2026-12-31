import {
  createSecretVaultSchema,
  type MemoryFolderColor,
  PERSONAL_VAULT,
  SECRET_VAULT_NAME_MAX,
  type SecretVaultAccessView,
  type SecretVaultView,
} from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type FormEvent, useId, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Input } from "@/components/ui/form/input";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { meQuery } from "@/modules/auth/api/session.api";
import { MemoryFolderColorPicker } from "@/modules/memory/components/memory-folder-color-picker";
import { FOLDER_ACCESS_ALWAYS } from "@/modules/memory/constants/memory-folder.constants";
import { useSecretVaultActions } from "@/modules/secrets/hooks/use-secret-vault-actions";
import { rolesQuery } from "@/modules/teams/api/teams.api";
import { SecretVaultAccessList } from "./secret-vault-access-list";
import { SecretVaultTile } from "./secret-vault-tile";

interface SecretVaultDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vault?: SecretVaultView;
}

interface VaultDraft {
  name: string;
  color: MemoryFolderColor;
  access: SecretVaultAccessView[];
}

export function SecretVaultDialog({ open, onOpenChange, vault }: SecretVaultDialogProps) {
  const t = useT();
  const id = useId();
  const navigate = useNavigate();
  const { create, update } = useSecretVaultActions();
  const { data: me } = useQuery(meQuery);
  const roles = useQuery({ ...rolesQuery, enabled: open });
  const [edits, setEdits] = useState<Partial<VaultDraft>>({});
  const [submitted, setSubmitted] = useState(false);
  const ownRoleId = me?.organization.role;
  const draft: VaultDraft = {
    name: vault?.name ?? "",
    color: vault?.color ?? "blue",
    access: vault?.access ?? [],
    ...edits,
  };
  const reserved = draft.name.trim().toLowerCase() === PERSONAL_VAULT;
  const nameIssue = reserved
    ? t("secrets.vaults.nameReserved")
    : submitted && !draft.name.trim()
      ? t("secrets.vaults.nameRequired")
      : undefined;
  const pending = create.isPending || update.isPending;
  const edit = (change: Partial<VaultDraft>) => setEdits((current) => ({ ...current, ...change }));

  const close = (next: boolean) => {
    if (pending) return;
    onOpenChange(next);
    if (next) return;
    setEdits({});
    setSubmitted(false);
  };

  const done = () => {
    onOpenChange(false);
    setEdits({});
    setSubmitted(false);
  };

  const accessOf = () => {
    const known = draft.access.filter(
      ({ roleId }) => !FOLDER_ACCESS_ALWAYS.includes(roleId) && roles.data?.some((role) => role.id === roleId),
    );
    if (!ownRoleId || FOLDER_ACCESS_ALWAYS.includes(ownRoleId)) return known;
    return [...known.filter(({ roleId }) => roleId !== ownRoleId), { roleId: ownRoleId, level: "edit" as const }];
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    const parsed = createSecretVaultSchema.safeParse({ ...draft, access: accessOf() });
    if (!parsed.success) return;
    if (!vault) {
      create.mutate(parsed.data, {
        onSuccess: (created) => {
          done();
          navigate({ to: "/secrets", search: { vault: created.id } });
        },
      });
      return;
    }
    const { access, ...look } = parsed.data;
    update.mutate({ id: vault.id, input: edits.access ? { ...look, access } : look }, { onSuccess: done });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t(vault ? "secrets.vaults.edit" : "secrets.vaults.create")}
      description={t("secrets.vaults.dialogDescription")}
      contentClassName="vault-dialog sm:max-w-md"
      footer={
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="glass" onClick={() => close(false)} className="h-11 sm:h-8">
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form={id} loading={pending} disabled={!roles.data} className="h-11 sm:h-8">
            {t(vault ? "secrets.vaults.save" : "secrets.vaults.submit")}
          </Button>
        </div>
      }
    >
      <form id={id} onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-name`} className="w-fit text-[13px] font-medium">
            {t("secrets.vaults.name")}
          </label>
          <div className="flex gap-2">
            <MemoryFolderColorPicker
              value={draft.color}
              onChange={(color) => edit({ color })}
              icon={<SecretVaultTile color={draft.color} size="md" />}
            />
            <Input
              id={`${id}-name`}
              value={draft.name}
              onChange={(event) => edit({ name: event.target.value })}
              placeholder={t("secrets.vaults.namePlaceholder")}
              maxLength={SECRET_VAULT_NAME_MAX}
              autoComplete="off"
              autoFocus={!vault}
              aria-invalid={Boolean(nameIssue)}
              aria-describedby={nameIssue ? `${id}-name-error` : undefined}
              className="h-11 sm:h-9"
            />
          </div>
          {nameIssue && (
            <p id={`${id}-name-error`} className="text-xs text-destructive">
              {nameIssue}
            </p>
          )}
        </div>
        <SecretVaultAccessList
          value={draft.access}
          onChange={(access) => edit({ access })}
          roles={roles.data}
          rolesFailed={roles.isError}
          onRetryRoles={() => roles.refetch()}
          ownRoleId={ownRoleId}
        />
      </form>
    </Dialog>
  );
}
