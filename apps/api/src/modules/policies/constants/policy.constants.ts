import type { GovernanceAccess } from "@/modules/policies/types/policy.types";

export const APPROVAL_PENDING_TTL_MS = 24 * 60 * 60 * 1000;

export const APPROVAL_USE_TTL_MS = 60 * 60 * 1000;

export const POLICY_COLUMNS = `id, name, source, tool, action, conditions, member_ids AS memberIds, position, enabled,
  created_by AS createdBy, created_at AS createdAt, updated_at AS updatedAt`;

export const APPROVAL_SELECT = `SELECT a.id, a.service_question AS serviceQuestion,a.service_origin AS serviceOrigin,a.policy_id AS policyId, p.name AS policyName, a.source, a.tool, a.args,
    a.args_hash AS argsHash, a.requested_by AS requestedBy, ru.name AS requesterName, ru.email AS requesterEmail,
    a.api_key_id AS apiKeyId, rk.name AS apiKeyName, a.status, a.decided_by AS decidedBy, du.name AS deciderName,
    a.decided_by_api_key_id AS deciderApiKeyId, dk.name AS deciderApiKeyName, a.decided_at AS decidedAt,
    a.reason, a.expires_at AS expiresAt, a.created_at AS createdAt,
    (SELECT CASE WHEN d.status = 'denied' THEN d.decided_at END FROM tool_approvals d
     WHERE d.organization_id = a.organization_id AND d.source = a.source AND d.tool = a.tool
       AND d.args_hash = a.args_hash AND d.policy_id = a.policy_id AND d.requested_by IS a.requested_by
       AND d.api_key_id IS a.api_key_id AND d.decided_at IS NOT NULL AND d.rowid < a.rowid
     ORDER BY d.decided_at DESC, d.rowid DESC LIMIT 1) AS previousDeniedAt
  FROM tool_approvals a
  LEFT JOIN tool_policies p ON p.organization_id = a.organization_id AND p.id = a.policy_id
  LEFT JOIN "user" ru ON ru.id = a.requested_by
  LEFT JOIN "user" du ON du.id = a.decided_by
  LEFT JOIN apikey rk ON rk.id = a.api_key_id AND rk.referenceId = a.organization_id
  LEFT JOIN apikey dk ON dk.id = a.decided_by_api_key_id AND dk.referenceId = a.organization_id`;

export const POLICY_AGENT_FORBIDDEN_MESSAGE =
  "Para mudar políticas por chave de API, o cargo precisa da permissão de configurar pelo agente.";

export const APPROVAL_AGENT_FORBIDDEN_MESSAGE =
  "Para decidir por chave de API, o cargo precisa da permissão de aprovar pelo agente.";

export const APPROVAL_OWN_REQUEST_MESSAGE =
  "Uma chave de API não decide um pedido feito pelo próprio dono da chave: decida no painel do runelay.";

export const POLICY_WRITE_ACCESS: GovernanceAccess = {
  permission: "policies.manage",
  agentPermission: "policies.agent",
  agentMessage: POLICY_AGENT_FORBIDDEN_MESSAGE,
};

export const APPROVAL_DECIDE_ACCESS: GovernanceAccess = {
  permission: "approvals.decide",
  agentPermission: "approvals.agent",
  agentMessage: APPROVAL_AGENT_FORBIDDEN_MESSAGE,
};

export const policyBlockedMessage = (name: string) => `Blocked by policy "${name}".`;

export const approvalRequiredMessage = (source: string, tool: string, name: string, url: string) =>
  `"${source}.${tool}" needs human approval (policy "${name}"). Ask the user to approve it at ${url}, then run the same call again.`;

export const approvalUrl = (origin: string, id: string) => `${origin}/approvals/${id}`;
