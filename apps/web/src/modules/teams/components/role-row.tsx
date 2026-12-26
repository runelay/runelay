import { Copy01Icon, Delete02Icon, PencilEdit02Icon, SquareLock02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { RoleView } from "@runelay/shared";
import { m, useReducedMotion } from "motion/react";
import { UI_REDUCED_MOTION, UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ROW_ACTIONS, ROW_HOVER } from "@/modules/teams/constants/teams.constants";
import { useCanDuplicateRole } from "@/modules/teams/hooks/use-can-duplicate-role";
import { isDraftRole, NEW_ROLE_ID, useDeleteRole } from "@/modules/teams/hooks/use-role-actions";
import { roleLabel } from "@/modules/teams/utils/role-label";
import { MoreMenu, type MoreMenuItem } from "./more-menu";
import { RoleTile } from "./role-tile";

interface RoleRowProps {
  role: RoleView;
  selected: boolean;
  editable: boolean;
  canDelete: boolean;
  onSelect: () => void;
  onDuplicate: () => void;
  onEdit: () => void;
}

export function RoleRow({ role, selected, editable, canDelete, onSelect, onDuplicate, onEdit }: RoleRowProps) {
  const t = useT();
  const still = useReducedMotion();
  const remove = useDeleteRole();
  const canDuplicate = useCanDuplicateRole(role);
  const fresh = role.id === NEW_ROLE_ID;
  const name = fresh ? t("teams.rolesPage.create") : roleLabel(role.id, role.name, t);
  const items: MoreMenuItem[] = [];
  if (canDuplicate)
    items.push({ id: "duplicate", label: t("teams.rolesPage.duplicate"), icon: Copy01Icon, onSelect: onDuplicate });
  if (editable && !role.builtIn)
    items.push({ id: "edit", label: t("teams.rolesPage.edit"), icon: PencilEdit02Icon, onSelect: onEdit });
  if (canDelete && !role.builtIn)
    items.push({
      id: "delete",
      label: t("teams.rolesPage.delete"),
      icon: Delete02Icon,
      destructive: true,
      confirm: {
        title: t("teams.rolesPage.deleteTitle", { name }),
        description: t("teams.rolesPage.deleteDescription"),
        confirmLabel: t("teams.rolesPage.delete"),
        onConfirm: () => remove.mutate(role),
      },
    });

  return (
    <div className={cn("group relative flex h-13 min-w-0 items-center rounded-lg sm:h-11", !selected && ROW_HOVER)}>
      {selected && (
        <m.span
          layoutId="role-list-active"
          transition={still ? UI_REDUCED_MOTION : UI_SPRING}
          className="absolute inset-0 rounded-lg bg-foreground/[0.07]"
        />
      )}
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected || undefined}
        aria-label={name}
        className="absolute inset-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:ring-inset"
      />
      <div
        className={cn(
          "pointer-events-none relative flex min-w-0 flex-1 items-center gap-2.5 pl-2",
          items.length > 0 ? "pr-1" : "pr-2",
        )}
      >
        <RoleTile icon={role.icon} color={role.color} size="md" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-center gap-1.5">
            <span
              className={cn(
                "truncate text-[13px] leading-[17px] font-medium",
                fresh && !role.name && "text-muted-foreground",
              )}
            >
              {name}
            </span>
            {role.builtIn && (
              <HugeiconsIcon
                icon={SquareLock02Icon}
                size={12}
                strokeWidth={1.8}
                className="shrink-0 text-muted-foreground"
                aria-label={t("teams.rolesPage.builtInHint")}
              />
            )}
            {role.isDefault && (
              <span className="shrink-0 rounded-full bg-foreground/[0.06] px-1.5 text-[10.5px] leading-[15px] font-medium text-muted-foreground">
                {t("teams.rolesPage.defaultTag")}
              </span>
            )}
          </span>
          <span className="truncate text-[11.5px] leading-[15px] text-muted-foreground">
            {t.plural("teams.rolesPage.permissionCount", role.permissions.length)} ·{" "}
            {t.plural("teams.rolesPage.members", role.memberCount)}
          </span>
        </span>
      </div>
      {items.length > 0 && (
        <div className={cn("relative shrink-0 pr-1.5", !selected && ROW_ACTIONS)}>
          <MoreMenu label={t("teams.rolesPage.actions", { name })} items={items} disabled={isDraftRole(role.id)} />
        </div>
      )}
    </div>
  );
}
