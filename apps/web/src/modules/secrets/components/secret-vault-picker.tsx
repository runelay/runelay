import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { SecretVaultView } from "@runelay/shared";
import { useState } from "react";
import { Popover } from "@/components/ui/overlay/popover";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { SecretVaultOptions } from "./secret-vault-options";
import { SecretVaultTile } from "./secret-vault-tile";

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
      className="w-(--radix-popover-trigger-width) min-w-60"
      trigger={
        <button
          type="button"
          aria-label={`${t("secrets.vaults.field")}: ${name}`}
          data-sound="tap"
          className="flex h-11 w-full min-w-0 items-center gap-2 rounded-md bg-muted/60 px-2.5 text-left text-base outline-none transition-[background-color,box-shadow] duration-200 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/30 sm:h-9 md:text-sm dark:bg-input/40 dark:hover:bg-input/60"
        >
          <SecretVaultTile color={current?.color} />
          <span className="min-w-0 flex-1 truncate">{name}</span>
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            size={14}
            strokeWidth={1.8}
            className={cn("shrink-0 transition-transform duration-200", open && "rotate-180")}
          />
        </button>
      }
    >
      <SecretVaultOptions vaults={vaults} value={value} onChange={choose} />
    </Popover>
  );
}
