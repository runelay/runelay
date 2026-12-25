import { UNRESTRICTED_ROLES_SQL } from "@/modules/organizations/constants/role.constants";

export const vaultLevel = (organization: string, vault: string, viewer: string) =>
  `(SELECT CASE WHEN seat.role IN (${UNRESTRICTED_ROLES_SQL}) THEN 'edit' ELSE (
       SELECT access.level FROM secret_vault_roles access
       WHERE access.organization_id = seat.organizationId AND access.vault_id = ${vault} AND access.role_id = seat.role
     ) END
     FROM member seat WHERE seat.organizationId = ${organization} AND seat.userId = ${viewer})`;

export const secretLevel = (secret: string, viewer: string) =>
  `CASE WHEN ${secret}.vault_id IS NULL THEN CASE WHEN ${secret}.owner_id = ${viewer} THEN 'edit' END
     ELSE ${vaultLevel(`${secret}.organization_id`, `${secret}.vault_id`, viewer)} END`;

export const readableBy = (secret: string, viewer: string) => `(${secretLevel(secret, viewer)}) IS NOT NULL`;
