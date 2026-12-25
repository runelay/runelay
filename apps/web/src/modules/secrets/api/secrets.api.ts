import type { CreateSecretInput, Page, SecretType, SecretView, UpdateSecretInput } from "@runelay/shared";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

const PAGE_SIZE = 30;

export const SECRETS_KEY = ["secrets"] as const;
export const SECRET_LISTS_KEY = [...SECRETS_KEY, "list"] as const;

export interface SecretListFilter {
  vault?: string;
  q?: string;
  type?: SecretType;
}

export const secretsQuery = ({ vault, q, type }: SecretListFilter) =>
  infiniteQueryOptions({
    queryKey: [...SECRET_LISTS_KEY, { vault, q, type }],
    queryFn: ({ pageParam }) =>
      api.get<Page<SecretView>>(
        `/secrets?${new URLSearchParams({
          ...(vault ? { vault } : {}),
          ...(q ? { q } : {}),
          ...(type ? { type } : {}),
          cursor: String(pageParam),
          limit: String(PAGE_SIZE),
        })}`,
      ),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextCursor,
  });

export const secretQuery = (id: string) =>
  queryOptions({
    queryKey: [...SECRETS_KEY, "detail", id],
    queryFn: () => api.get<SecretView>(`/secrets/${encodeURIComponent(id)}`),
  });

export const createSecret = (input: CreateSecretInput) => api.post<SecretView>("/secrets", input);

export const updateSecret = (id: string, input: UpdateSecretInput) =>
  api.patch<SecretView>(`/secrets/${encodeURIComponent(id)}`, input);

export const deleteSecret = (id: string) => api.delete<null>(`/secrets/${encodeURIComponent(id)}`);
