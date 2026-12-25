import { useRouter, useRouterState } from "@tanstack/react-router";
import type { ComponentType } from "react";
import { ListSkeleton } from "@/components/ui/display/list-skeleton";

interface LeafSkeletonProps {
  within: string;
}

export function LeafSkeleton({ within }: LeafSkeletonProps) {
  const { routesById } = useRouter();
  const routeId = useRouterState({ select: (state) => state.matches.at(-1)?.routeId });
  const nested = routeId !== within && routeId?.startsWith(`${within}/`);
  const Pending = (nested && routesById[routeId]?.options.pendingComponent) as ComponentType | undefined | false;

  return Pending ? <Pending /> : <ListSkeleton />;
}
