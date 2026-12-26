import { isBuiltInRole, type OrganizationView, organizationCode } from "@runelay/shared";
import { type RoleTranslator, roleLabel } from "@/modules/teams/utils/role-label";

export const organizationRoleLabel = ({ role, roleName }: OrganizationView, t?: RoleTranslator) =>
  isBuiltInRole(role) || roleName ? roleLabel(role, roleName ?? "", t) : null;

export const organizationReference = (organization: OrganizationView, t?: RoleTranslator) =>
  [organizationCode(organization.id), organizationRoleLabel(organization, t)].filter(Boolean).join(" · ");

export const organizationTitle = (organization: OrganizationView) =>
  `${organization.name} (${organizationReference(organization)})`;
