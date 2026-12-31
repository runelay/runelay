import type { MeView, SetupStatusView } from "@runelay/shared";
import { type QueryClient, queryOptions } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";
import { api, ApiError } from "@/lib/api-client";
import { loadWithTimeout } from "@/lib/load-with-timeout";
import { ME_QUERY_KEY, queryClient } from "@/lib/query-client";
import { ORGANIZATION_MUTATION_KEY } from "@/modules/organizations/constants/organizations.constants";

export const fetchMe = () => loadWithTimeout((signal) => api.get<MeView>("/me", signal));

export const meQuery = queryOptions({
  queryKey: ME_QUERY_KEY,
  queryFn: fetchMe,
  networkMode: "always",
  staleTime: Number.POSITIVE_INFINITY,
  refetchOnWindowFocus: () => queryClient.isMutating({ mutationKey: ORGANIZATION_MUTATION_KEY }) === 0 && "always",
});

export const setupStatusQuery = queryOptions({
  queryKey: ["setup-status"],
  networkMode: "always",
  queryFn: () => loadWithTimeout((signal) => api.get<SetupStatusView>("/setup", signal)),
  staleTime: 0,
});

const LOGIN_REQUIRED = new Set(["SESSION_REQUIRED", "UNAUTHORIZED", "ORGANIZATION_REQUIRED", "FORBIDDEN"]);

export const requireSession = async (client: QueryClient, href: string) => {
  try {
    return await client.ensureQueryData(meQuery);
  } catch (error) {
    if (error instanceof ApiError && LOGIN_REQUIRED.has(error.code)) {
      throw redirect({ to: "/login", search: { redirect: href } });
    }
    throw error;
  }
};
