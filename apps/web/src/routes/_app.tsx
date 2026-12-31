import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/app-shell";
import { AppShellSkeleton } from "@/components/layout/app-shell-skeleton";
import { requireSession } from "@/modules/auth/api/session.api";

export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ context, location }) => {
    await requireSession(context.queryClient, location.href);
  },
  pendingComponent: AppShellSkeleton,
  component: AppShell,
});
