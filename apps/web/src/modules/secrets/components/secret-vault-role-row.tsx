import type { SecretVaultLevel } from "@runelay/shared";
import { Select } from "@/components/ui/form/select";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { RoleBadge } from "@/modules/teams/components/role-badge";

export type VaultAccessChoice = SecretVaultLevel | "none";

interface SecretVaultRoleRowProps {
  roleId: string;
  label: string;
  level: VaultAccessChoice;
  lockedNote?: string;
  readOnlyRole?: boolean;
  onChange: (level: VaultAccessChoice) => void;
}

const CHOICES: VaultAccessChoice[] = ["none", "use", "edit"];

export function SecretVaultRoleRow({
  roleId,
  label,
  level,
  lockedNote,
  readOnlyRole = false,
  onChange,
}: SecretVaultRoleRowProps) {
  const t = useT();

  return (
    <li className="flex min-h-11 items-center gap-3 pl-3 sm:min-h-10">
      <span className="flex min-w-0 flex-1">
        <RoleBadge role={roleId} label={label} />
      </span>
      {lockedNote ? (
        <span className="max-w-[60%] shrink-0 pr-3 text-right text-[13px] text-muted-foreground sm:max-w-none">
          {lockedNote}
        </span>
      ) : (
        <Select<VaultAccessChoice>
          variant="ghost"
          align="end"
          label={`${t("secrets.vaults.access")}: ${label}`}
          value={level}
          onChange={onChange}
          className={cn("h-11 gap-1.5 px-2 sm:h-8", level !== "none" && "text-foreground")}
          options={CHOICES.map((choice) => {
            const locked = readOnlyRole && choice === "edit";
            return {
              value: choice,
              label: t(`secrets.vaults.levels.${choice}`),
              description: t(locked ? "secrets.vaults.viewerLocked" : `secrets.vaults.levelHints.${choice}`),
              disabled: locked,
            };
          })}
        />
      )}
    </li>
  );
}
