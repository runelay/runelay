import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import { PageTransitionOverlay } from "@/components/layout/page-transition-overlay";
import { RootSkeleton } from "@/components/layout/root-skeleton";
import { Toaster } from "@/components/ui/overlay/toaster";
import { movedAddress } from "@/modules/knowledge/moved-address";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  beforeLoad: ({ location }) => {
    const moved = movedAddress(location.pathname, { ...location.search });
    if (moved) throw moved;
  },
  pendingComponent: RootSkeleton,
  component: RootLayout,
});

function RootLayout() {
  return (
    <div className="min-h-dvh bg-sidebar text-foreground antialiased">
      <Outlet />
      <Toaster />
      <PageTransitionOverlay />
    </div>
  );
}
