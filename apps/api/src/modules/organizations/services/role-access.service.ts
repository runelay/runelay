import { fail, isBuiltInRole, ok, type Result } from "@runelay/shared";
import { UNRESTRICTED_ROLES } from "@/modules/organizations/constants/role.constants";
import { countRoleRows } from "@/modules/organizations/repositories/role.repository";
import { accessOf, isUnrestricted } from "@/modules/organizations/services/permission.service";
import type { RoleAccessMessages } from "@/modules/organizations/types/role.types";

export const ensureAssignableRoles = (
  organizationId: string,
  viewerId: string | null,
  roleIds: string[],
  keepingRoleIds: string[],
  messages: RoleAccessMessages,
): Result<null> => {
  if (roleIds.some((id) => (UNRESTRICTED_ROLES as readonly string[]).includes(id)))
    return fail("INVALID_INPUT", messages.roles);
  const customIds = roleIds.filter((id) => !isBuiltInRole(id));
  if (customIds.length > 0) {
    const found = countRoleRows(organizationId, customIds);
    if (found.error) return found;
    if (found.data !== customIds.length) return fail("INVALID_INPUT", messages.roles);
  }
  const access = accessOf(organizationId, viewerId);
  if (access.error) return access;
  const keepsAccess =
    isUnrestricted(access.data) || (access.data.role !== null && keepingRoleIds.includes(access.data.role));
  return keepsAccess ? ok(null) : fail("INVALID_INPUT", messages.ownRole);
};
