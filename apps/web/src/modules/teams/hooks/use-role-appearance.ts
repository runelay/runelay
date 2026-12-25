import { BUILT_IN_ROLE_APPEARANCE, DEFAULT_ROLE, isBuiltInRole } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { rolesQuery } from "@/modules/teams/api/teams.api";
import { BUILT_IN_ROLE_COLOR } from "@/modules/teams/constants/role-appearance.constants";

export const useRoleAppearance = (roleId: string) => {
  const { data: roles } = useQuery(rolesQuery);
  const role = roles?.find((item) => item.id === roleId);
  if (role) return { icon: role.icon, color: role.color };
  const id = isBuiltInRole(roleId) ? roleId : DEFAULT_ROLE;
  return { icon: BUILT_IN_ROLE_APPEARANCE[id].icon, color: BUILT_IN_ROLE_COLOR[id] };
};
