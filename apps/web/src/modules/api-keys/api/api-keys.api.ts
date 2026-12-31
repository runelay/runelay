import type {
  ApiKeyView,
  AuditEventView,
  CreateApiKeyInput,
  CreatedApiKeyView,
  KeyActivityInput,
  Page,
} from "@runelay/shared";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { loadWithTimeout } from "@/lib/load-with-timeout";

export const apiKeysQuery = queryOptions({
  queryKey: ["api-keys"],
  queryFn: () => api.get<ApiKeyView[]>("/api-keys"),
});

export const ownApiKeysQuery = (query = "") =>
  queryOptions({
    queryKey: ["api-keys", "own", { query }],
    networkMode: "always",
    queryFn: () => {
      const params = new URLSearchParams({ owner: "me", ...(query ? { query } : {}) });
      return loadWithTimeout((signal) => api.get<ApiKeyView[]>(`/api-keys?${params}`, signal), query ? 10_000 : 3_000);
    },
  });

const ACTIVITY_PAGE_SIZE = 30;

export type KeyActivityFilter = Partial<Pick<KeyActivityInput, "kind" | "status" | "query">>;

export const apiKeyActivityQuery = (id: string, { kind, status, query }: KeyActivityFilter = {}) =>
  infiniteQueryOptions({
    queryKey: ["api-keys", id, "activity", { kind, status, query }],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ cursor: String(pageParam), limit: String(ACTIVITY_PAGE_SIZE) });
      if (kind) params.set("kind", kind);
      if (status) params.set("status", status);
      if (query) params.set("query", query);
      return api.get<Page<AuditEventView>>(`/api-keys/${encodeURIComponent(id)}/activity?${params}`);
    },
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextCursor,
  });

export const createApiKey = (input: CreateApiKeyInput) => api.post<CreatedApiKeyView>("/api-keys", input);

export const deleteApiKey = (id: string) => api.delete<null>(`/api-keys/${encodeURIComponent(id)}`);
