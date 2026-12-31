import { QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { LazyMotion, MotionConfig } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ListSkeleton } from "@/components/ui/display/list-skeleton";
import { RouteError } from "@/components/ui/display/route-error";
import { loadInitialLocale } from "@/lib/i18n/locale";
import motionFeatures from "@/lib/motion-features";
import { listenOAuthTabs } from "@/lib/oauth-tab";
import { releasePointerFocus } from "@/lib/pointer-focus";
import { queryClient } from "@/lib/query-client";
import { startSound } from "@/lib/sound";
import { meQuery } from "@/modules/auth/api/session.api";
import { followActiveOrganization } from "@/modules/organizations/utils/follow-active-organization";
import { isSharePage } from "@/modules/shares/utils/is-share-page";
import { routeTree } from "@/routeTree.gen";
import "slot-text/style.css";
import "@/styles.css";

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
  defaultPendingMs: 100,
  defaultPendingMinMs: 300,
  defaultPendingComponent: ListSkeleton,
  defaultErrorComponent: RouteError,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

startSound();
releasePointerFocus();
followActiveOrganization(queryClient, router);
listenOAuthTabs(({ name, error }) =>
  router.navigate({ to: "/connectors/$name", params: { name }, search: { oauth_error: error } }),
);

if (window.runelayDesktop?.platform === "darwin") document.documentElement.dataset.macWindow = "";

const root = document.getElementById("root");
if (root) {
  if (!isSharePage(window.location.pathname)) void queryClient.prefetchQuery(meQuery);
  const startup = document.getElementById("startup");
  const failed = () => startup?.dispatchEvent(new Event("failed"));
  const unsubscribe = router.subscribe("onResolved", () => {
    unsubscribe();
    startup?.dispatchEvent(new Event("ready"));
  });
  void loadInitialLocale()
    .then(() => {
      createRoot(root, { onUncaughtError: failed }).render(
        <StrictMode>
          <QueryClientProvider client={queryClient}>
            <LazyMotion features={motionFeatures}>
              <MotionConfig reducedMotion="user">
                <RouterProvider router={router} />
              </MotionConfig>
            </LazyMotion>
          </QueryClientProvider>
        </StrictMode>,
      );
    })
    .catch(failed);
}
