import type { ApprovalFilter, ApprovalView, Page } from "@runelay/shared";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { approvalInterval, canRefreshApproval, canReopenApproval } from "@/modules/approvals/utils/approval-refresh";

const PAGE_SIZE = 30;

export const APPROVAL_LIST_KEY = ["approvals", "list"] as const;

export type ApprovalVerdict = "approve" | "deny";

const detailPath = (id: string) => `/approvals/${encodeURIComponent(id)}`;

const listPath = (status: ApprovalFilter, cursor: number) =>
  `/approvals?${new URLSearchParams({ status, cursor: String(cursor), limit: String(PAGE_SIZE) })}`;

export const approvalsQuery = (status: ApprovalFilter) =>
  infiniteQueryOptions({
    queryKey: [...APPROVAL_LIST_KEY, status],
    queryFn: ({ pageParam }) => api.get<Page<ApprovalView>>(listPath(status, pageParam)),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextCursor,
    refetchInterval: 15_000,
  });

export const approvalQuery = (id: string) =>
  queryOptions({
    queryKey: ["approvals", "detail", id],
    queryFn: () => api.get<ApprovalView>(detailPath(id)),
    refetchInterval: ({ state }) => approvalInterval(state),
    refetchOnMount: ({ state }) => canReopenApproval(state),
    refetchOnWindowFocus: ({ state }) => canRefreshApproval(state),
    refetchOnReconnect: ({ state }) => canRefreshApproval(state),
  });

export const decideApproval = (id: string, verdict: ApprovalVerdict, serviceQuestion = false) =>
  serviceQuestion
    ? api.post<ApprovalView>(`${detailPath(id)}/consent`, { allow: verdict === "approve" })
    : api.post<ApprovalView>(`${detailPath(id)}/${verdict}`);
