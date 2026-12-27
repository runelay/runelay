import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ownApiKeysQuery } from "@/modules/api-keys/api/api-keys.api";
import { meQuery } from "@/modules/auth/api/session.api";
import { onboardingQuery } from "@/modules/onboarding/api/onboarding.api";
import { useReconnectReminder } from "@/modules/reconnect/hooks/use-reconnect-reminder";
import { desktopStartupQuery } from "@/modules/settings/api/desktop-startup.api";
import { DESKTOP_VARIANT_STEPS, SETUP_STEPS } from "@/modules/setup/constants/setup.constants";
import { addSetupMark, setupScope, useSetupMarks } from "@/modules/setup/stores/setup-marks.store";
import type { SetupStepId } from "@/modules/setup/types/setup.types";
import { usedKeyNames } from "@/modules/setup/utils/key-usage";

const CHAINED_STEPS = SETUP_STEPS.filter((step) => step.id !== "desktop");

export const useSetupProgress = (organizationId: string) => {
  const { data: me } = useSuspenseQuery(meQuery);
  const scope = setupScope(organizationId, me.user.id);
  const { data: onboarding } = useQuery(onboardingQuery);
  const { data: apiKeys, isPending: keysPending } = useQuery(ownApiKeysQuery());
  const bridge = window.runelayDesktop;
  const { data: startup, isPending: startupPending } = useQuery(desktopStartupQuery(bridge));
  const startupLoaded = !bridge?.getStartup || !startupPending;
  const visibleSteps = bridge?.setupAgents
    ? SETUP_STEPS.filter((step) => DESKTOP_VARIANT_STEPS.includes(step.id))
    : startup?.supported && startup.local !== false
      ? SETUP_STEPS
      : CHAINED_STEPS;
  const { count: reloginCount, isPending: authPending, dismissedAll, dismissAll } = useReconnectReminder();
  const marked = useSetupMarks(scope);
  const guideFinished = marked.includes("finished");
  const usedKeys = usedKeyNames(apiKeys);

  const onboardingDone = (id: string) => Boolean(onboarding?.steps.some((step) => step.id === id && step.done));

  const sourceReady = onboardingDone("source");

  const isDone = (id: SetupStepId) => {
    if (id === "agents") return guideFinished || usedKeys.length > 0 || onboardingDone("agent");
    if (id === "desktop") return Boolean(startup?.openAtLogin) || marked.includes(id);
    return dismissedAll || (sourceReady && reloginCount === 0) || marked.includes(id);
  };

  const steps = visibleSteps.map((step) => ({ ...step, done: isDone(step.id) }));
  const currentStep = steps.find((step) => !step.done) ?? null;
  const loaded = Boolean(onboarding) && startupLoaded && !keysPending && !authPending;
  const completed = steps.filter((step) => step.done).length;

  return {
    steps,
    guideFinished,
    confirmed: onboardingDone("agent"),
    currentStep,
    markDone: (id: "accounts" | "desktop") => addSetupMark(scope, id),
    reloginCount,
    dismissedAll,
    dismissAll,
    usedKeys,
    sourceReady,
    scope,
    isDone,
    completed,
    total: steps.length,
    finished: marked.includes("completed") || completed === steps.length,
    loaded,
  };
};
