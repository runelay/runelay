import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppShellSkeleton } from "@/components/layout/app-shell-skeleton";
import { ownApiKeysQuery } from "@/modules/api-keys/api/api-keys.api";
import { requireSession } from "@/modules/auth/api/session.api";
import { onboardingQuery } from "@/modules/onboarding/api/onboarding.api";
import { readSetupMarks, setupScope } from "@/modules/setup/stores/setup-marks.store";
import { usedKeyNames } from "@/modules/setup/utils/key-usage";

export const Route = createFileRoute("/")({
  beforeLoad: async ({ context }) => {
    const me = await requireSession(context.queryClient, "/overview");
    if (me.organization.role === "viewer") throw redirect({ to: "/overview" });
    const [onboarding, apiKeys] = await Promise.all([
      context.queryClient.fetchQuery(onboardingQuery).catch(() => null),
      context.queryClient.fetchQuery(ownApiKeysQuery()).catch(() => null),
    ]);
    const agentsReady =
      Boolean(onboarding?.steps.some((step) => step.id === "agent" && step.done)) ||
      usedKeyNames(apiKeys ?? undefined).length > 0 ||
      readSetupMarks(setupScope(me.organization.id, me.user.id)).some(
        (mark) => mark === "agents" || mark === "finished",
      );
    throw redirect({
      to: onboarding && apiKeys && !agentsReady ? "/setup" : "/overview",
    });
  },
  pendingComponent: AppShellSkeleton,
});
