import { UnfoldMoreIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { SecretVaultView } from "@runelay/shared";
import { useState } from "react";
import { Popover } from "@/components/ui/overlay/popover";
import { useT } from "@/lib/i18n";
import { ROW_SELECT } from "@/modules/secrets/constants/secret.constants";
import { SecretVaultOptions } from "./secret-vault-options";

interface SecretVaultPickerProps {
  vaults: SecretVaultView[];
  value: string | null;
  onChange: (vaultId: string | null) => void;
}

export function SecretVaultPicker({ vaults, value, onChange }: SecretVaultPickerProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const current = vaults.find(({ id }) => id === value);
  const name = current?.name ?? t("secrets.vaults.personal");

  const choose = (vaultId: string | null) => {
    setOpen(false);
    onChange(vaultId);
  };

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      fitViewport
      align="end"
      className="w-64"
      trigger={
        <button
          type="button"
          aria-label={`${t("secrets.vaults.field")}: ${name}`}
          data-sound="tap"
          className={ROW_SELECT}
        >
          <span className="truncate">{name}</span>
          <HugeiconsIcon icon={UnfoldMoreIcon} size={14} strokeWidth={1.8} className="shrink-0 text-muted-foreground" />
        </button>
      }
    >
      <SecretVaultOptions vaults={vaults} value={value} onChange={choose} />
    </Popover>
  );
}
