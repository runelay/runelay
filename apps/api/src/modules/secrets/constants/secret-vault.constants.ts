import { vaultLevel } from "@/modules/secrets/utils/secret-access";

export const SECRET_VAULT_MANAGE_MESSAGE =
  "Só quem gerencia cargos e pode editar este cofre muda o nome, a cor, o acesso ou apaga o cofre.";

export const SECRET_VAULT_ROLES_MESSAGE =
  "Escolha cargos que existem nesta organização. Dono e admin sempre podem editar e não entram na lista.";

export const SECRET_VAULT_OWN_ROLE_MESSAGE = "Inclua o seu cargo com edição, senão você perde o acesso a este cofre.";

export const SECRET_VAULT_VIEWER_MESSAGE = "O cargo Só leitura pode usar um cofre, mas não editar.";

export const SECRET_VAULT_NOT_EMPTY_MESSAGE = "Este cofre ainda tem segredos. Mova ou apague todos antes de apagar.";

export const secretVaultTakenMessage = (name: string) => `Já existe um cofre "${name}" nesta organização.`;

export const SECRET_VAULT_SELECT = `SELECT * FROM (
    SELECT v.id, v.name, v.color, ${vaultLevel("v.organization_id", "v.id", "?2")} AS level,
      (SELECT COUNT(*) FROM user_secrets s WHERE s.organization_id = v.organization_id AND s.vault_id = v.id)
        AS itemCount,
      (SELECT json_group_array(json_object('roleId', r.role_id, 'level', r.level)) FROM secret_vault_roles r
       WHERE r.organization_id = v.organization_id AND r.vault_id = v.id) AS access
    FROM secret_vaults v WHERE v.organization_id = ?1
  ) WHERE level IS NOT NULL`;
