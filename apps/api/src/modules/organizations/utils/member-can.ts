import { BUILT_IN_ROLE_PERMISSIONS, BUILT_IN_ROLES, DEFAULT_ROLE, type TeamPermission } from "@runelay/shared";

const quoted = (values: readonly string[]) => values.map((value) => `'${value}'`).join(", ") || "NULL";

export const memberCan = (organization: string, user: string, permission: TeamPermission) => {
  const allowed = BUILT_IN_ROLES.filter((role) => BUILT_IN_ROLE_PERMISSIONS[role].includes(permission));
  return `EXISTS (SELECT 1 FROM member holder
     LEFT JOIN organization_roles held ON held.organization_id = holder.organizationId AND held.id = holder.role
     WHERE holder.organizationId = ${organization} AND holder.userId = ${user} AND CASE
       WHEN holder.role IN (${quoted(BUILT_IN_ROLES)}) THEN holder.role IN (${quoted(allowed)})
       WHEN held.permissions IS NULL THEN ${allowed.includes(DEFAULT_ROLE) ? 1 : 0}
       WHEN json_valid(held.permissions) THEN EXISTS (
         SELECT 1 FROM json_each(held.permissions) WHERE value = '${permission}')
       ELSE 0 END)`;
};
