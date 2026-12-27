import { readableBy } from "@/modules/secrets/utils/secret-access";

export const SECRET_REQUEST_PENDING_MS = 15 * 60_000;

export const SECRET_APPROVED_TTL_MS = { hour: 60 * 60_000, always: 5 * 60_000 } as const;

export const SECRET_SHARE_APPROVED_TTL_MS = 5 * 60_000;

export const SECRET_SHARE_PANEL_ONLY_MESSAGE = "Aprove este link de compartilhamento pelo painel do runelay.";

export const SECRET_DENIED_COOLDOWN_MS = 5 * 60_000;

export const SECRET_REQUEST_RETENTION_MS = 30 * 24 * 60 * 60_000;

export const SECRET_REQUEST_PENDING_PER_SECRET = 5;

export const SECRET_REQUEST_PENDING_PER_KEY = 20;

export const SECRET_REQUEST_LIST_LIMIT = 50;

export const SECRET_WAIT_BUDGET_MS = 45_000;

export const SECRET_WAIT_POLL_MS = 1_000;

export const SECRET_SOCKET_CHANGED = "changed";

export const SECRET_SOCKET_MAX_PAYLOAD_BYTES = 1_024;

export const SECRET_REQUEST_SELECT = `SELECT r.id, s.name AS secretName, v.name AS vaultName, r.api_key_id AS apiKeyId, k.name AS apiKeyName,
    k.start AS apiKeyStart, r.destination, r.destination_shared AS destinationShared,
    r.organization_id AS organizationId, o.name AS organizationName, s.approval, r.purpose, r.status,
    r.created_at AS createdAt, r.decided_at AS decidedAt, r.expires_at AS expiresAt
  FROM secret_requests r
  JOIN member m ON m.userId = r.owner_id AND m.organizationId = r.organization_id
  JOIN organization o ON o.id = r.organization_id
  JOIN user_secrets s ON s.organization_id = r.organization_id AND s.id = r.secret_id
    AND ${readableBy("s", "r.owner_id")}
  LEFT JOIN secret_vaults v ON v.organization_id = s.organization_id AND v.id = s.vault_id
  LEFT JOIN apikey k ON k.id = r.api_key_id AND k.referenceId = r.organization_id`;

export const SECRET_ORIGIN_MESSAGE = "Esta rota só aceita chamadas do endereço deste servidor.";

export const SECRET_SOCKET_UPGRADE_MESSAGE = "Esta rota só aceita conexões WebSocket.";

export const secretRequestUrl = (origin: string, id: string) => `${origin}/secrets/requests/${id}`;

export const SECRET_APPROVAL_GONE_MESSAGE = "The approval is no longer available. Run the same call again.";

export const secretApprovalRequiredMessage = (names: string[], urls: string[]) =>
  `Reading the secret ${names.map((name) => `"${name}"`).join(" and ")} needs the user's approval. Ask the user to approve it at ${urls.join(" and ")} or in the runelay desktop app, then run the same call again.`;

export const secretAmbiguousMessage = (name: string, vaults: string[]) =>
  `More than one secret named "${name}" is granted to this API key. Pass vault with one of: ${vaults.map((vault) => `"${vault}"`).join(", ")}.`;

export const secretUnknownFieldMessage = (name: string, fields: string[]) =>
  `The secret "${name}" does not have that field. Its fields are: ${fields.join(", ")}.`;

export const secretWithoutFieldsMessage = (name: string) =>
  `The secret "${name}" holds a single value: leave field out.`;

export const secretFieldRequiredMessage = (name: string, fields: string[]) =>
  `The secret "${name}" has several fields: pass field with one of: ${fields.join(", ")}.`;

export const secretDeniedMessage = (name: string) =>
  `The user denied reading the secret "${name}". Do not retry and do not ask for it again unless the user tells you to.`;

export const secretShareApprovalRequiredMessage = (names: string[], urls: string[]) =>
  `Creating a share link for the secret ${names.map((name) => `"${name}"`).join(" and ")} needs the user's approval for this link. Ask the user to approve it at ${urls.join(" and ")}, then run the same call again.`;

export const secretShareDeniedMessage = (name: string) =>
  `The user denied a share link for the secret "${name}". Do not retry and do not ask for it again unless the user tells you to.`;
