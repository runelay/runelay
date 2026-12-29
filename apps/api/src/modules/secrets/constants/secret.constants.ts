import { readableBy, secretLevel } from "@/modules/secrets/utils/secret-access";

export const SECRET_TABLE = "user_secrets";

export const REVEAL_SECRET_TOOL = "reveal_secret";

export const SECRET_SESSION_ONLY_MESSAGE =
  "Segredos só são criados, trocados e listados no painel, com login. Chaves de API não têm acesso.";

export const SECRET_GRANTED_KEY_ONLY_MESSAGE =
  "Esta rota lista os segredos liberados para a chave de API que chama. Com login, use o painel.";

export const secretTakenMessage = (name: string) => `Já existe um segredo "${name}" neste cofre.`;

export const SECRET_EDIT_FORBIDDEN_MESSAGE =
  "Seu cargo só pode usar os segredos deste cofre, não criar, alterar ou apagar.";

export const SECRET_VALUE_TYPE_MESSAGE = "Este item tem vários campos: envie fields em vez de value.";

export const SECRET_FIELDS_TYPE_MESSAGE = "Este item tem um valor só: envie value em vez de fields.";

export const SECRET_FIELDS_TOTAL_MESSAGE = "Os valores passam do tamanho máximo do item.";

export const secretFieldWithoutValueMessage = (name: string) => `O campo "${name}" é novo e precisa de um valor.`;

export const SECRET_UNKNOWN_FIELD_MESSAGE = "Este item não tem esse campo.";

export const SECRET_UNKNOWN_KEYS_MESSAGE = "Alguma das chaves escolhidas não existe nesta organização.";

export const SECRET_FOREIGN_KEYS_MESSAGE = "Um segredo só pode ser liberado para as suas próprias chaves de API.";

export const SECRET_VISIBLE = `s.organization_id = ?1 AND ${readableBy("s", "?2")}`;

export const SECRET_VIEW_SELECT = `SELECT s.id, s.name, s.type, s.field_names AS fieldNames, s.site, s.vault_id AS vaultId,
    v.name AS vaultName, ${secretLevel("s", "?2")} AS level,
    s.approval, s.owner_id AS ownerId, s.received_from AS receivedFrom, s.created_at AS createdAt, s.updated_at AS updatedAt,
    (SELECT json_group_array(g.api_key_id) FROM user_secret_grants g
     JOIN apikey k ON k.id = g.api_key_id AND k.referenceId = g.organization_id
     JOIN api_key_owners o ON o.key_id = g.api_key_id AND o.user_id = ?2
     WHERE g.organization_id = s.organization_id AND g.secret_id = s.id) AS apiKeyIds
  FROM user_secrets s
  LEFT JOIN secret_vaults v ON v.organization_id = s.organization_id AND v.id = s.vault_id`;
