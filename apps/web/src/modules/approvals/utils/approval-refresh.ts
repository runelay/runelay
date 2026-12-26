import type { ApprovalView } from "@runelay/shared";
import type { QueryState } from "@tanstack/react-query";
import { ApiError } from "@/lib/api-client";
import {
  APPROVAL_POLL_MS,
  OPEN_APPROVAL_STATUSES,
  TEMPORARY_REFUSALS,
} from "@/modules/approvals/constants/approval.constants";

type ApprovalState = Pick<QueryState<ApprovalView>, "data" | "error" | "errorUpdatedAt">;

const isSettled = ({ data }: ApprovalState) => data !== undefined && !OPEN_APPROVAL_STATUSES.includes(data.status);

const isRefused = ({ error }: ApprovalState) =>
  error instanceof ApiError && error.status >= 400 && error.status < 500 && !TEMPORARY_REFUSALS.includes(error.status);

const waitOf = ({ status, retryAfter }: ApiError) =>
  Math.max(status === 429 ? APPROVAL_POLL_MS : 0, retryAfter * 1_000);

const waitLeft = ({ error, errorUpdatedAt }: ApprovalState, now: number) =>
  error instanceof ApiError ? Math.max(0, errorUpdatedAt + waitOf(error) - now) : 0;

export const approvalInterval = (state: ApprovalState, now = Date.now()) =>
  !state.data || isSettled(state) || isRefused(state) ? false : waitLeft(state, now) || APPROVAL_POLL_MS;

export const canReopenApproval = (state: ApprovalState, now = Date.now()) => waitLeft(state, now) === 0;

export const canRefreshApproval = (state: ApprovalState, now = Date.now()) =>
  !isSettled(state) && !isRefused(state) && canReopenApproval(state, now);
