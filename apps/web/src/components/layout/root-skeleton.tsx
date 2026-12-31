import { useRouter, useRouterState } from "@tanstack/react-router";
import type { ComponentType } from "react";
import { ListSkeleton } from "@/components/ui/display/list-skeleton";

export function RootSkeleton() {
  const { routesById } = useRouter();
  const routeId = useRouterState({ select: (state) => state.matches.at(1)?.routeId });
  const Pending = routeId && (routesById[routeId]?.options.pendingComponent as ComponentType | undefined);

  return Pending ? <Pending /> : <ListSkeleton />;
}
