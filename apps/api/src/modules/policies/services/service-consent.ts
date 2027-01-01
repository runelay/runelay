import { attemptSync, fail, ok, type Result } from "@runelay/shared";
import { env } from "@/config/env";
import { db } from "@/db/connection";
import type { ToolArgs } from "@/modules/connectors/types/connector.types";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import { APPROVAL_PENDING_TTL_MS, approvalUrl } from "@/modules/policies/constants/policy.constants";
import { expireStaleApprovals } from "@/modules/policies/repositories/approval.repository";
import { hashArgs } from "@/modules/policies/utils/canonical-json";
import { listGrantedValues } from "@/modules/secrets/services/secret.service";
import { findSource } from "@/modules/sources/repositories/source.repository";
import { connectionSecrets } from "@/modules/sources/utils/connection-secrets";
import { seal, unseal } from "@/shared/crypto";
import { redactValues } from "@/shared/utils/redact-values";

export interface ServiceCall extends GatewayCaller {
  source: string;
  url: string;
  grant: string;
  tool: string;
  args: ToolArgs;
}

export interface Continuation {
  requestState: string;
  inputResponses: Record<string, { action: "accept"; content: Record<string, "ALLOW_ONCE"> }>;
}

const storage = (organizationId: string, id: string) => ({
  organizationId,
  table: "tool_approvals.service_state",
  row: id,
});
const pending = (id: string) =>
  fail(
    "APPROVAL_REQUIRED",
    "Confirme a solicitação do serviço em " + approvalUrl(env.PUBLIC_URL, id) + " e repita apenas esta chamada.",
    { approvalId: id },
  );
const binding = (call: ServiceCall) => hashArgs([call.grant, call.url, call.args]);
const activeRow = (call: ServiceCall, now: string) =>
  db
    .query<
      { id: string; status: string; state: string },
      [string, string, string, string, string | null, string | null, string]
    >(
      `SELECT id,status,service_state AS state FROM tool_approvals WHERE organization_id=? AND source=? AND tool=? AND args_hash=?
  AND requested_by IS ? AND api_key_id IS ? AND service_question IS NOT NULL AND service_state IS NOT NULL
  AND status IN ('approved','pending') AND expires_at>? ORDER BY created_at DESC LIMIT 1`,
    )
    .get(call.organizationId, call.source, call.tool, binding(call), call.viewerId, call.apiKeyId, now);

export const takeConsent = (call: ServiceCall): Result<Continuation | null> => {
  const now = new Date().toISOString();
  const expired = expireStaleApprovals(call.organizationId, now);
  if (expired.error) return expired;
  const found = attemptSync(() => activeRow(call, now), "STORAGE_FAILED");
  if (found.error) return found;
  const row = found.data;
  if (!row) return ok(null);
  if (row.status === "pending") return pending(row.id);
  const data = unseal<Continuation>(row.state, storage(call.organizationId, row.id));
  if (data.error) return data;
  const consumed = attemptSync(
    () =>
      db
        .query(
          `UPDATE tool_approvals SET status='used'
  WHERE organization_id=? AND id=? AND status='approved' AND expires_at>? AND service_state=?`,
        )
        .run(call.organizationId, row.id, now, row.state),
    "STORAGE_FAILED",
  );
  if (consumed.error) return consumed;
  return consumed.data.changes === 1 ? data : fail("CONFLICT");
};

export const askConsent = (call: ServiceCall, question: string, continuation: Continuation) => {
  const { organizationId, source, tool, apiKeyId, viewerId } = call;
  if (!viewerId) return fail("FORBIDDEN");
  const src = findSource({ organizationId, name: source });
  if (
    src.error ||
    !src.data.enabled ||
    src.data.oauth.workspaceGrant !== call.grant ||
    src.data.config.kind !== "mcp" ||
    src.data.config.url !== call.url
  )
    return fail("NEEDS_AUTH");
  const secrets = apiKeyId ? listGrantedValues(organizationId, apiKeyId) : ok([]);
  if (secrets.error) return secrets;
  const hidden = [...secrets.data, ...connectionSecrets(src.data), continuation.requestState];
  const now = Date.now();
  const iso = new Date(now).toISOString();
  const saved = attemptSync(
    db.transaction(() => {
      const active = activeRow(call, iso);
      if (active) return active.id;
      const id = crypto.randomUUID();
      db.query(
        `INSERT INTO tool_approvals(organization_id,id,policy_id,source,tool,args,args_hash,requested_by,api_key_id,status,created_at,expires_at,service_origin,service_question,service_state)
    VALUES(?,?,'',?,?,?,?,?,?,'pending',?,?,?,?,?)`,
      ).run(
        organizationId,
        id,
        source,
        tool,
        JSON.stringify(redactValues(call.args, hidden)),
        binding(call),
        viewerId,
        apiKeyId,
        iso,
        new Date(now + APPROVAL_PENDING_TTL_MS).toISOString(),
        new URL(call.url).origin,
        redactValues(question, hidden),
        seal(continuation, storage(organizationId, id)),
      );
      return id;
    }),
    "STORAGE_FAILED",
  );
  return saved.error ? saved : pending(saved.data);
};
