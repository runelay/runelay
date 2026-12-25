import { type ApprovalView, fail, type ListApprovalsInput, ok, type Page, type Result } from "@runelay/shared";
import { can } from "@/modules/organizations/services/permission.service";
import { APPROVAL_OWN_REQUEST_MESSAGE, APPROVAL_USE_TTL_MS } from "@/modules/policies/constants/policy.constants";
import {
  decideApprovalRow,
  expireStaleApprovals,
  findApprovalRow,
  listApprovalRows,
} from "@/modules/policies/repositories/approval.repository";
import type { ApprovalDecider, ApprovalRow } from "@/modules/policies/types/policy.types";
import { findSource } from "@/modules/sources/repositories/source.repository";
import { sourceOrigin } from "@/modules/sources/utils/source-origin";
import { pageOf } from "@/shared/utils/page";

const approvalNotFound = () => fail("APPROVAL_NOT_FOUND");

const parseArgs = (args: string): unknown => JSON.parse(args);

const originOf = (organizationId: string, name: string) => {
  const source = findSource({ organizationId, name });
  return source.data ? sourceOrigin(source.data.config) : null;
};

const toApprovalViews = (organizationId: string, rows: ApprovalRow[]): ApprovalView[] => {
  const names = [...new Set(rows.map(({ source }) => source))];
  const origins = new Map(names.map((name) => [name, originOf(organizationId, name)]));
  return rows.map(({ args, ...row }) => {
    const origin = origins.get(row.source);
    return { ...row, args: parseArgs(args), ...(origin ? { sourceOrigin: origin } : {}) };
  });
};

const approvalViewOf = (organizationId: string, row: ApprovalRow): Result<ApprovalView> => {
  const [view] = toApprovalViews(organizationId, [row]);
  return view ? ok(view) : approvalNotFound();
};

const nowIso = () => new Date().toISOString();

const isDecider = (organizationId: string, viewerId: string | null) =>
  can(organizationId, viewerId, "approvals.decide");

export const listApprovals = (
  organizationId: string,
  viewerId: string | null,
  { status, cursor, limit }: ListApprovalsInput,
): Result<Page<ApprovalView>> => {
  const expired = expireStaleApprovals(organizationId, nowIso());
  if (expired.error) return expired;
  const decider = isDecider(organizationId, viewerId);
  if (decider.error) return decider;
  const listed = listApprovalRows(organizationId, {
    status,
    requestedBy: viewerId,
    onlyOwn: !decider.data,
    cursor,
    limit,
  });
  if (listed.error) return listed;
  return ok(pageOf(toApprovalViews(organizationId, listed.data.rows), listed.data.total, cursor));
};

export const getApproval = (organizationId: string, viewerId: string | null, id: string): Result<ApprovalView> => {
  const expired = expireStaleApprovals(organizationId, nowIso());
  if (expired.error) return expired;
  const row = findApprovalRow(organizationId, id);
  if (row.error) return row;
  if (!row.data) return approvalNotFound();
  if (row.data.requestedBy !== viewerId || viewerId === null) {
    const decider = isDecider(organizationId, viewerId);
    if (decider.error) return decider;
    if (!decider.data) return approvalNotFound();
  }
  return approvalViewOf(organizationId, row.data);
};

const decide = (
  organizationId: string,
  id: string,
  decider: ApprovalDecider,
  status: "approved" | "denied",
  reason: string | null,
): Result<ApprovalView> => {
  const now = nowIso();
  const expired = expireStaleApprovals(organizationId, now);
  if (expired.error) return expired;
  const current = findApprovalRow(organizationId, id);
  if (current.error) return current;
  if (!current.data) return approvalNotFound();
  if (decider.apiKeyId && current.data.requestedBy === decider.userId)
    return fail("FORBIDDEN", APPROVAL_OWN_REQUEST_MESSAGE);
  if (current.data.status !== "pending") return fail("CONFLICT");
  const expiresAt = status === "approved" ? new Date(Date.parse(now) + APPROVAL_USE_TTL_MS).toISOString() : null;
  const decided = decideApprovalRow(organizationId, id, {
    status,
    decidedBy: decider.userId,
    decidedByApiKeyId: decider.apiKeyId,
    reason,
    now,
    expiresAt,
  });
  if (decided.error) return decided;
  if (!decided.data) return fail("CONFLICT");
  const row = findApprovalRow(organizationId, id);
  if (row.error) return row;
  return row.data ? approvalViewOf(organizationId, row.data) : approvalNotFound();
};

export const approveApproval = (organizationId: string, id: string, decider: ApprovalDecider) =>
  decide(organizationId, id, decider, "approved", null);

export const denyApproval = (organizationId: string, id: string, decider: ApprovalDecider, reason?: string) =>
  decide(organizationId, id, decider, "denied", reason || null);
