import { Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { SecretVaultView } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { SecretVaultTile } from "./secret-vault-tile";

interface SecretVaultOptionsProps {
  vaults: SecretVaultView[];
  value: string | null | undefined;
  exclude?: string | null;
  onChange: (vaultId: string | null) => void;
}

export function SecretVaultOptions({ vaults, value, exclude, onChange }: SecretVaultOptionsProps) {
  const t = useT();
  const options = [
    { id: null, name: t("secrets.vaults.personal"), color: undefined },
    ...vaults.filter(({ level }) => level === "edit"),
  ].filter(({ id }) => id !== exclude);

  return (
    <div role="listbox" aria-label={t("secrets.vaults.field")} className="flex flex-col gap-0.5">
      {options.map(({ id, name, color }) => {
        const selected = value === id;
        return (
          <button
            key={id ?? "personal"}
            type="button"
            role="option"
            aria-selected={selected}
            onClick={() => onChange(id)}
            className={cn(
              "flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] font-medium outline-none transition-colors duration-200 hover:bg-foreground/[0.06] focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:ring-inset sm:min-h-9",
              selected && "bg-foreground/[0.06]",
            )}
          >
            <SecretVaultTile color={color} />
            <span className="min-w-0 flex-1 truncate">{name}</span>
            {id === null && (
              <span className="shrink-0 text-xs font-normal text-muted-foreground">
                {t("secrets.vaults.personalHint")}
              </span>
            )}
            <HugeiconsIcon
              icon={Tick02Icon}
              size={15}
              strokeWidth={2}
              aria-hidden
              className={cn(
                "shrink-0 transition-[opacity,scale] duration-150",
                selected ? "scale-100 opacity-100" : "scale-75 opacity-0",
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
