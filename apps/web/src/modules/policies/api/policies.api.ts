import type { CreatePolicyInput, PolicyView, ToolView, UpdatePolicyInput } from "@runelay/shared";
import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export const policiesQuery = queryOptions({
  queryKey: ["policies"],
  queryFn: () => api.get<PolicyView[]>("/policies"),
});

export const sourceToolsQuery = (source: string) =>
  queryOptions({
    queryKey: ["tools", "source", source],
    queryFn: () => api.get<ToolView[]>(`/tools?${new URLSearchParams({ source, limit: "200" })}`),
    enabled: source !== "*" && source !== "",
    staleTime: 60_000,
  });

export const createPolicy = (input: CreatePolicyInput) => api.post<PolicyView>("/policies", input);

export const updatePolicy = (id: string, input: UpdatePolicyInput) =>
  api.patch<PolicyView>(`/policies/${encodeURIComponent(id)}`, input);

export const deletePolicy = (id: string) => api.delete<null>(`/policies/${encodeURIComponent(id)}`);
