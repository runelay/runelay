import type { ApprovalFilter, ApprovalView, Page } from "@runelay/shared";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

const PAGE_SIZE = 30;

const listPath = (status: ApprovalFilter, cursor: number) =>
  `/approvals?${new URLSearchParams({ status, cursor: String(cursor), limit: String(PAGE_SIZE) })}`;

export const approvalsQuery = (status: ApprovalFilter) =>
  infiniteQueryOptions({
    queryKey: ["approvals", "list", status],
    queryFn: ({ pageParam }) => api.get<Page<ApprovalView>>(listPath(status, pageParam)),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextCursor,
    refetchInterval: 15_000,
  });

export const approvalQuery = (id: string) =>
  queryOptions({
    queryKey: ["approvals", "detail", id],
    queryFn: () => api.get<ApprovalView>(`/approvals/${encodeURIComponent(id)}`),
  });
