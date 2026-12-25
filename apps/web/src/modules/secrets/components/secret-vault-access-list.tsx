import type { RoleView, SecretVaultAccessView } from "@runelay/shared";
import { Button } from "@/components/ui/action/button";
import { Skeleton } from "@/components/ui/display/skeleton";
import { useT } from "@/lib/i18n";
import { FOLDER_ACCESS_ALWAYS } from "@/modules/memory/constants/memory-folder.constants";
import { isDraftRole } from "@/modules/teams/hooks/use-role-actions";
import { roleLabel } from "@/modules/teams/utils/role-label";
import { SecretVaultRoleRow, type VaultAccessChoice } from "./secret-vault-role-row";

interface SecretVaultAccessListProps {
  value: SecretVaultAccessView[];
  onChange: (access: SecretVaultAccessView[]) => void;
  roles?: RoleView[];
  rolesFailed: boolean;
  onRetryRoles: () => void;
  ownRoleId?: string;
}

const PLACEHOLDERS = [0, 1, 2, 3];
const READ_ONLY_ROLE = "viewer";

export function SecretVaultAccessList({
  value,
  onChange,
  roles,
  rolesFailed,
  onRetryRoles,
  ownRoleId,
}: SecretVaultAccessListProps) {
  const t = useT();

  const change = (roleId: string, level: VaultAccessChoice) => {
    const rest = value.filter((entry) => entry.roleId !== roleId);
    onChange(level === "none" ? rest : [...rest, { roleId, level }]);
  };

  const lockedNote = (roleId: string) => {
    if (FOLDER_ACCESS_ALWAYS.includes(roleId)) return t("secrets.vaults.always");
    return roleId === ownRoleId ? `${t("secrets.vaults.ownRole")} · ${t("secrets.vaults.levels.edit")}` : undefined;
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium">{t("secrets.vaults.access")}</span>
      {roles ? (
        <ul className="flex flex-col rounded-lg bg-muted/60 py-1 dark:bg-input/40">
          {roles
            .filter((role) => !isDraftRole(role.id))
            .map((role) => (
              <SecretVaultRoleRow
                key={role.id}
                roleId={role.id}
                label={roleLabel(role.id, role.name, t)}
                level={value.find((entry) => entry.roleId === role.id)?.level ?? "none"}
                lockedNote={lockedNote(role.id)}
                readOnlyRole={role.id === READ_ONLY_ROLE}
                onChange={(level) => change(role.id, level)}
              />
            ))}
        </ul>
      ) : rolesFailed ? (
        <div role="alert" className="flex min-h-9 flex-wrap items-center justify-between gap-2 text-[13px]">
          <span className="text-pretty text-destructive">{t("secrets.vaults.rolesFailed")}</span>
          <Button type="button" variant="glass" size="sm" onClick={onRetryRoles}>
            {t("secrets.retry")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5" aria-busy="true">
          {PLACEHOLDERS.map((item) => (
            <Skeleton key={item} className="h-9 bg-muted/60" />
          ))}
        </div>
      )}
      <p className="text-xs text-pretty text-muted-foreground">{t("secrets.vaults.useWarning")}</p>
    </div>
  );
}
