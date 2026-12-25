import { Delete02Icon, FolderTransferIcon, MoreHorizontalIcon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { SecretVaultView, SecretView } from "@runelay/shared";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { IconAction } from "@/components/ui/action/icon-action";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { DropdownMenu } from "@/components/ui/overlay/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { useT } from "@/lib/i18n";
import { useSecretActions } from "@/modules/secrets/hooks/use-secret-actions";
import { secretKind } from "@/modules/secrets/utils/secret-kind";
import { SecretApprovalRow } from "./secret-approval-row";
import { SecretBox } from "./secret-box";
import { SecretContent } from "./secret-content";
import { SecretDetailBody } from "./secret-detail-body";
import { SecretEditDialog } from "./secret-edit-dialog";
import { SecretMoveDialog } from "./secret-move-dialog";
import { SecretReaders } from "./secret-readers";
import { SecretTypeTile } from "./secret-type-tile";

interface SecretDetailProps {
  secret: SecretView;
  vaults: SecretVaultView[];
  onBack: () => void;
  onClose: () => void;
}

export function SecretDetail({ secret, vaults, onBack, onClose }: SecretDetailProps) {
  const t = useT();
  const { update, remove } = useSecretActions(secret.id);
  const moreRef = useRef<HTMLButtonElement>(null);
  const confirmNext = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [moving, setMoving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const editable = secret.level === "edit";
  const movable = editable && (secret.vaultId !== null || vaults.some(({ level }) => level === "edit"));

  const confirmRemove = () => {
    onClose();
    remove.mutate(secret);
  };

  return (
    <div className="contents">
      <SecretDetailBody
        onBack={onBack}
        actions={
          editable ? (
            <div className="flex shrink-0 items-center gap-0.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setEditing(true)}
                aria-label={t("secrets.edit")}
                className="h-11 bg-foreground/[0.06] text-foreground max-sm:w-11 max-sm:px-0 sm:h-8"
              >
                <HugeiconsIcon icon={PencilEdit02Icon} size={16} strokeWidth={1.6} />
                <span className="max-sm:hidden">{t("secrets.edit")}</span>
              </Button>
              <DropdownMenu
                open={menuOpen}
                onOpenChange={setMenuOpen}
                onCloseAutoFocus={(event) => {
                  if (!confirmNext.current) return;
                  confirmNext.current = false;
                  event.preventDefault();
                  setConfirming(true);
                }}
                className="w-56"
                trigger={
                  <IconAction
                    ref={moreRef}
                    icon={MoreHorizontalIcon}
                    label={t("secrets.detail.more")}
                    className="size-11 text-foreground sm:size-8"
                  />
                }
              >
                {movable && (
                  <DropdownMenuItem icon={FolderTransferIcon} onSelect={() => setMoving(true)}>
                    {t("secrets.move.action")}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  icon={Delete02Icon}
                  destructive
                  onSelect={() => {
                    confirmNext.current = true;
                  }}
                >
                  {t("secrets.delete")}
                </DropdownMenuItem>
              </DropdownMenu>
            </div>
          ) : (
            <span className="shrink-0 rounded-md bg-foreground/[0.06] px-2.5 py-1 text-xs font-medium text-foreground">
              {t("secrets.detail.useOnly")}
            </span>
          )
        }
        tile={<SecretTypeTile type={secret.type} size="lg" />}
        title={secret.name}
        subtitle={secretKind(secret, t)}
      >
        <SecretContent secret={secret} />
        <SecretBox>
          <SecretReaders secret={secret} />
          <SecretApprovalRow secret={secret} />
        </SecretBox>
        {(secret.vaultId || !editable) && (
          <p className="max-w-xl px-3.5 text-[11.5px] leading-4 text-pretty text-muted-foreground">
            {!editable && t("secrets.detail.useOnlyContent")} {secret.vaultId && t("secrets.detail.readersHint")}
          </p>
        )}
      </SecretDetailBody>
      {editable && (
        <ConfirmPopover
          open={confirming}
          onOpenChange={setConfirming}
          anchorRef={moreRef}
          title={t("secrets.deleteTitle", { name: secret.name })}
          description={t("secrets.deleteDescription")}
          confirmLabel={t("secrets.delete")}
          onConfirm={confirmRemove}
        />
      )}
      {editable && <SecretEditDialog open={editing} onOpenChange={setEditing} secret={secret} />}
      {movable && (
        <SecretMoveDialog
          open={moving}
          onOpenChange={setMoving}
          secret={secret}
          vaults={vaults}
          onMove={(vaultId) => update.mutate({ secret, input: { vaultId } })}
        />
      )}
    </div>
  );
}
