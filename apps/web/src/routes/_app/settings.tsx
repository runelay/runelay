import { createFileRoute, Outlet } from "@tanstack/react-router";
import { LeafSkeleton } from "@/components/layout/leaf-skeleton";

export const Route = createFileRoute("/_app/settings")({
  pendingComponent: () => <LeafSkeleton within="/_app/settings" />,
  component: SettingsLayout,
});

function SettingsLayout() {
  return (
    <div className="flex max-w-2xl flex-col">
      <Outlet />
    </div>
  );
}
