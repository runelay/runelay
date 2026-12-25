export const SECRET_REQUEST_PENDING_MS = 15 * 60_000;

export const SECRET_APPROVED_TTL_MS = { hour: 60 * 60_000, always: 5 * 60_000 } as const;

export const SECRET_DENIED_COOLDOWN_MS = 5 * 60_000;

export const SECRET_REQUEST_RETENTION_MS = 30 * 24 * 60 * 60_000;

export const SECRET_REQUEST_LIST_LIMIT = 50;

export const SECRET_WAIT_BUDGET_MS = 45_000;

export const SECRET_WAIT_POLL_MS = 1_000;

export const SECRET_SOCKET_CHANGED = "changed";

export const SECRET_SOCKET_MAX_PAYLOAD_BYTES = 1_024;

export const SECRET_REQUEST_SELECT = `SELECT r.id, s.name AS secretName, r.api_key_id AS apiKeyId, k.name AS apiKeyName,
    r.organization_id AS organizationId, o.name AS organizationName, s.approval, r.status,
    r.created_at AS createdAt, r.decided_at AS decidedAt, r.expires_at AS expiresAt
  FROM secret_requests r
  JOIN member m ON m.userId = r.owner_id AND m.organizationId = r.organization_id
  JOIN organization o ON o.id = r.organization_id
  JOIN user_secrets s ON s.organization_id = r.organization_id AND s.id = r.secret_id AND s.owner_id = r.owner_id
  LEFT JOIN apikey k ON k.id = r.api_key_id AND k.referenceId = r.organization_id`;

export const SECRET_ORIGIN_MESSAGE = "Esta rota só aceita chamadas do endereço deste servidor.";

export const SECRET_SOCKET_UPGRADE_MESSAGE = "Esta rota só aceita conexões WebSocket.";

export const secretRequestUrl = (origin: string, id: string) => `${origin}/secrets/requests/${id}`;

export const SECRET_APPROVAL_GONE_MESSAGE = "The approval is no longer available. Run the same call again.";

export const secretApprovalRequiredMessage = (names: string[], urls: string[]) =>
  `Reading the secret ${names.map((name) => `"${name}"`).join(" and ")} needs the user's approval. Ask the user to approve it at ${urls.join(" and ")} or in the runelay desktop app, then run the same call again.`;

export const secretDeniedMessage = (name: string) =>
  `The user denied reading the secret "${name}". Do not retry and do not ask for it again unless the user tells you to.`;
