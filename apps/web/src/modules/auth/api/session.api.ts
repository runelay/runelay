import type { MeView, SetupStatusView } from "@runelay/shared";
import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { ME_QUERY_KEY, queryClient } from "@/lib/query-client";
import { ORGANIZATION_MUTATION_KEY } from "@/modules/organizations/constants/organizations.constants";

export const fetchMe = () => api.get<MeView>("/me");

export const meQuery = queryOptions({
  queryKey: ME_QUERY_KEY,
  queryFn: fetchMe,
  staleTime: Number.POSITIVE_INFINITY,
  refetchOnWindowFocus: () => queryClient.isMutating({ mutationKey: ORGANIZATION_MUTATION_KEY }) === 0 && "always",
});

export const setupStatusQuery = queryOptions({
  queryKey: ["setup-status"],
  queryFn: () => api.get<SetupStatusView>("/setup"),
  staleTime: 0,
});
