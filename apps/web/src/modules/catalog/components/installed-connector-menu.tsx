import {
  Delete02Icon,
  Key01Icon,
  LinkSquare01Icon,
  MoreHorizontalIcon,
  RefreshIcon,
  UserAdd01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { CatalogConnectorView } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { DropdownMenu } from "@/components/ui/overlay/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { DropdownMenuSeparator } from "@/components/ui/overlay/dropdown-menu-separator";
import { useT } from "@/lib/i18n";
import { installConnector } from "@/modules/catalog/api/catalog.api";
import type { useCatalogActions } from "@/modules/catalog/hooks/use-catalog-actions";
import { sourcesQuery } from "@/modules/sources/api/sources.api";
import { useCanDeleteSource } from "@/modules/sources/hooks/use-can-delete-source";
import { AddAccountDialog } from "./add-account-dialog";

interface InstalledConnectorMenuProps {
  connector: CatalogConnectorView;
  actions: ReturnType<typeof useCatalogActions>;
  onUseToken?: () => void;
  onAddKeyAccount: () => void;
}

export function InstalledConnectorMenu({
  connector,
  actions,
  onUseToken,
  onAddKeyAccount,
}: InstalledConnectorMenuProps) {
  const t = useT();
  const navigate = useNavigate();
  const { data: sources } = useQuery(sourcesQuery);
  const canDelete = useCanDeleteSource(sources?.find((source) => source.name === actions.sourceName));
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [adding, setAdding] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const keepFocusRef = useRef(false);

  return (
    <div className="shrink-0">
      <DropdownMenu
        open={open}
        onOpenChange={setOpen}
        className="w-44"
        onCloseAutoFocus={(event) => {
          if (!keepFocusRef.current) return;
          keepFocusRef.current = false;
          event.preventDefault();
          setConfirming(true);
        }}
        trigger={
          <Button
            ref={menuButtonRef}
            variant="ghost"
            size="icon-sm"
            aria-label={t("catalog.options", { name: connector.name })}
          >
            <HugeiconsIcon icon={MoreHorizontalIcon} size={17} strokeWidth={1.6} />
          </Button>
        }
      >
        <DropdownMenuItem
          icon={LinkSquare01Icon}
          onSelect={() => navigate({ to: "/connectors/$name", params: { name: actions.sourceName } })}
        >
          {t("catalog.open")}
        </DropdownMenuItem>
        {connector.auth === "oauth" && (
          <DropdownMenuItem icon={RefreshIcon} disabled={actions.reconnect.isPending} onSelect={actions.startReconnect}>
            {t("catalog.reconnect")}
          </DropdownMenuItem>
        )}
        {onUseToken && (
          <DropdownMenuItem icon={Key01Icon} onSelect={onUseToken}>
            {t("catalog.useToken")}
          </DropdownMenuItem>
        )}
        {connector.auth !== "none" && (
          <DropdownMenuItem
            icon={UserAdd01Icon}
            onSelect={() => (connector.auth === "oauth" ? setAdding(true) : onAddKeyAccount())}
          >
            {t("catalog.addAccount.action")}
          </DropdownMenuItem>
        )}
        {canDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              icon={Delete02Icon}
              destructive
              onSelect={() => {
                keepFocusRef.current = true;
                setOpen(false);
              }}
            >
              {t("catalog.remove")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenu>
      <ConfirmPopover
        open={confirming}
        onOpenChange={setConfirming}
        anchorRef={menuButtonRef}
        title={t("catalog.removeTitle", { name: connector.name })}
        description={t("catalog.removeDescription")}
        confirmLabel={t("catalog.remove")}
        onConfirm={() => actions.remove.mutate()}
      />
      {connector.auth === "oauth" && (
        <AddAccountDialog
          key={actions.sourceName}
          name={connector.name}
          sourceName={actions.sourceName}
          createAccount={(name) => installConnector(connector.id, { name })}
          open={adding}
          onOpenChange={setAdding}
        />
      )}
    </div>
  );
}
