import type { SecretVaultView, SecretView } from "@runelay/shared";
import { useState } from "react";
import { AnimatedHeight } from "@/components/layout/animated-height";
import { Button } from "@/components/ui/action/button";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { SecretVaultOptions } from "./secret-vault-options";

interface SecretMoveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  secret: SecretView;
  vaults: SecretVaultView[];
  onMove: (vaultId: string | null) => void;
}

export function SecretMoveDialog({ open, onOpenChange, secret, vaults, onMove }: SecretMoveDialogProps) {
  const t = useT();
  const [target, setTarget] = useState<string | null>();
  const chosen = vaults.find(({ id }) => id === target);

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) setTarget(undefined);
  };

  const move = () => {
    if (target === undefined) return;
    close(false);
    onMove(target);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t("secrets.move.title", { name: secret.name })}
      description={t("secrets.move.description")}
      contentClassName="sm:max-w-sm"
      footer={
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="glass" onClick={() => close(false)} className="h-11 sm:h-8">
            {t("common.actions.cancel")}
          </Button>
          <Button onClick={move} disabled={target === undefined} className="h-11 sm:h-8">
            {t("secrets.move.submit")}
          </Button>
        </div>
      }
    >
      <SecretVaultOptions vaults={vaults} value={target} exclude={secret.vaultId} onChange={setTarget} />
      <AnimatedHeight>
        {target !== undefined && (
          <p className="text-xs text-pretty text-muted-foreground">
            {chosen ? t("secrets.move.toShared", { name: chosen.name }) : t("secrets.move.toPersonal")}
          </p>
        )}
      </AnimatedHeight>
    </Dialog>
  );
}
