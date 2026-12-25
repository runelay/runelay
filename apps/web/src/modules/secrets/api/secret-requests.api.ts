import type { SecretRequestView } from "@runelay/shared";
import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

const PENDING_POLL_MS = 3_000;

export type SecretRequestDecision = "approve" | "deny";

const requestPath = (id: string) => `/secrets/requests/${encodeURIComponent(id)}`;

export const secretRequestQuery = (id: string) =>
  queryOptions({
    queryKey: ["secret-requests", id],
    queryFn: () => api.get<SecretRequestView>(requestPath(id)),
    refetchInterval: ({ state: { data } }) => (data?.status === "pending" ? PENDING_POLL_MS : false),
  });

export const decideSecretRequest = (id: string, decision: SecretRequestDecision) =>
  api.post<SecretRequestView>(`${requestPath(id)}/${decision}`);
