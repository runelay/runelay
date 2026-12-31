import type { OnboardingView } from "@runelay/shared";
import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { loadWithTimeout } from "@/lib/load-with-timeout";

export const onboardingQuery = queryOptions({
  queryKey: ["onboarding"],
  networkMode: "always",
  queryFn: () => loadWithTimeout((signal) => api.get<OnboardingView>("/onboarding", signal), 3_000),
});
