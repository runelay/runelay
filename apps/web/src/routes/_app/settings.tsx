import { createFileRoute, Outlet } from "@tanstack/react-router";
import { LeafSkeleton } from "@/components/layout/leaf-skeleton";

export const Route = createFileRoute("/_app/settings")({
  pendingComponent: () => <LeafSkeleton within="/_app/settings" />,
  component: Outlet,
});
