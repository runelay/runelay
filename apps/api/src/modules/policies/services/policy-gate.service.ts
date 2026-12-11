import { fail, ok, type Result } from "@runelay/shared";
import { env } from "@/config/env";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import {
  APPROVAL_PENDING_TTL_MS,
  approvalRequiredMessage,
  approvalUrl,
  policyBlockedMessage,
} from "@/modules/policies/constants/policy.constants";
import {
  consumeApprovedCall,
  expireStaleApprovals,
  findOrCreatePendingApproval,
} from "@/modules/policies/repositories/approval.repository";
import { listActivePolicies } from "@/modules/policies/services/policy.service";
import { hashArgs } from "@/modules/policies/utils/canonical-json";
import { firstMatchingPolicy } from "@/modules/policies/utils/match-policy";

export const checkToolPolicy = (caller: GatewayCaller, source: string, tool: string, args: unknown): Result<null> => {
  const policies = listActivePolicies(caller.organizationId);
  if (policies.error) return policies;
  const policy = firstMatchingPolicy(policies.data, source, tool, args);
  if (!policy || policy.action === "allow") return ok(null);
  if (policy.action === "deny") return fail("FORBIDDEN", policyBlockedMessage(policy.name));

  const now = new Date().toISOString();
  const expired = expireStaleApprovals(caller.organizationId, now);
  if (expired.error) return expired;
  const key = {
    organizationId: caller.organizationId,
    source,
    tool,
    argsHash: hashArgs(args),
    requestedBy: caller.viewerId,
  };
  const consumed = consumeApprovedCall(key, now);
  if (consumed.error) return consumed;
  if (consumed.data) return ok(null);

  const pending = findOrCreatePendingApproval(
    {
      ...key,
      id: crypto.randomUUID(),
      policyId: policy.id,
      args: JSON.stringify(args ?? {}),
      apiKeyId: caller.apiKeyId,
      expiresAt: new Date(Date.parse(now) + APPROVAL_PENDING_TTL_MS).toISOString(),
    },
    now,
  );
  if (pending.error) return pending;
  return fail(
    "APPROVAL_REQUIRED",
    approvalRequiredMessage(source, tool, policy.name, approvalUrl(env.PUBLIC_URL, pending.data)),
    { approvalId: pending.data },
  );
};
