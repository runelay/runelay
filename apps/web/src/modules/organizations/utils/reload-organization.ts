import type { QueryClient } from "@tanstack/react-query";
import type { RegisteredRouter } from "@tanstack/react-router";
import { ME_QUERY_KEY } from "@/lib/query-client";

export const reloadOrganization = async (queryClient: QueryClient, router: RegisteredRouter, leavePage: boolean) => {
  const reloaded = queryClient.resetQueries({ predicate: (query) => query.queryKey[0] !== ME_QUERY_KEY[0] });
  if (leavePage) await router.navigate({ to: "/overview", ignoreBlocker: true });
  await reloaded;
  await router.invalidate();
};
