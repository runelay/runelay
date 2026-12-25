import type { SecretRequestView } from "@runelay/shared";
import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

const PENDING_POLL_MS = 3_000;
const LIST_POLL_MS = 10_000;

export type SecretRequestDecision = "approve" | "deny";

const requestPath = (id: string) => `/secrets/requests/${encodeURIComponent(id)}`;

export const secretRequestsQuery = queryOptions({
  queryKey: ["secret-requests", "list"],
  queryFn: () => api.get<{ items: SecretRequestView[] }>("/secrets/requests"),
  refetchInterval: LIST_POLL_MS,
});

export const secretRequestQuery = (id: string) =>
  queryOptions({
    queryKey: ["secret-requests", id],
    queryFn: () => api.get<SecretRequestView>(requestPath(id)),
    refetchInterval: ({ state: { data } }) => (data?.status === "pending" ? PENDING_POLL_MS : false),
  });

export const decideSecretRequest = (id: string, decision: SecretRequestDecision) =>
  api.post<SecretRequestView>(`${requestPath(id)}/${decision}`);
