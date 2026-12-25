import { Delete02Icon, MoreHorizontalIcon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { SecretVaultView } from "@runelay/shared";
import { linkOptions, useNavigate } from "@tanstack/react-router";
import { type MouseEvent, useRef, useState } from "react";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { DropdownMenu } from "@/components/ui/overlay/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { useT } from "@/lib/i18n";
import { useSecretVaultActions } from "@/modules/secrets/hooks/use-secret-vault-actions";
import { SecretNavLink } from "./secret-nav-link";
import { SecretVaultDialog } from "./secret-vault-dialog";
import { SecretVaultTile } from "./secret-vault-tile";

interface SecretVaultNavItemProps {
  vault: SecretVaultView;
  active: boolean;
  scope: string;
  onNavigate?: () => void;
}

export function SecretVaultNavItem({ vault, active, scope, onNavigate }: SecretVaultNavItemProps) {
  const t = useT();
  const navigate = useNavigate();
  const { remove } = useSecretVaultActions();
  const moreRef = useRef<HTMLButtonElement>(null);
  const confirmNext = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const occupied = vault.itemCount > 0;

  const openMenu = (event: MouseEvent) => {
    if (!vault.canManage) return;
    event.preventDefault();
    setMenuOpen(true);
  };

  const confirmRemove = () => {
    if (active) navigate({ to: "/secrets", replace: true });
    remove.mutate(vault);
  };

  return (
    <div className="group relative">
      <SecretNavLink
        link={linkOptions({ to: "/secrets", search: { vault: vault.id } })}
        icon={<SecretVaultTile color={vault.color} />}
        label={vault.name}
        count={vault.itemCount}
        active={active}
        scope={scope}
        withMenu={vault.canManage}
        onNavigate={onNavigate}
        onContextMenu={openMenu}
      />
      {vault.canManage && (
        <DropdownMenu
          open={menuOpen}
          onOpenChange={setMenuOpen}
          onCloseAutoFocus={(event) => {
            if (!confirmNext.current) return;
            confirmNext.current = false;
            event.preventDefault();
            setConfirming(true);
          }}
          align="start"
          className="w-56"
          trigger={
            <button
              ref={moreRef}
              type="button"
              aria-label={`${t("secrets.vaults.more")}: ${vault.name}`}
              className="pressable absolute top-1/2 right-1 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground opacity-0 outline-none transition-[opacity,color] duration-200 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/25 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100 lg:size-6"
            >
              <HugeiconsIcon icon={MoreHorizontalIcon} size={14} strokeWidth={2.2} />
            </button>
          }
        >
          <DropdownMenuItem icon={PencilEdit02Icon} onSelect={() => setEditing(true)}>
            {t("secrets.vaults.edit")}
          </DropdownMenuItem>
          <DropdownMenuItem
            icon={Delete02Icon}
            destructive
            disabled={occupied}
            onSelect={() => {
              confirmNext.current = true;
            }}
          >
            {t("secrets.vaults.delete")}
          </DropdownMenuItem>
          {occupied && (
            <p className="px-2.5 pb-1.5 text-xs text-pretty text-muted-foreground">
              {t("secrets.vaults.deleteLocked")}
            </p>
          )}
        </DropdownMenu>
      )}
      {vault.canManage && (
        <ConfirmPopover
          open={confirming}
          onOpenChange={setConfirming}
          anchorRef={moreRef}
          align="start"
          title={t("secrets.vaults.deleteTitle", { name: vault.name })}
          description={t("secrets.vaults.deleteDescription")}
          confirmLabel={t("secrets.vaults.delete")}
          onConfirm={confirmRemove}
        />
      )}
      {vault.canManage && <SecretVaultDialog open={editing} onOpenChange={setEditing} vault={vault} />}
    </div>
  );
}
