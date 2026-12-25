import { createFileRoute } from "@tanstack/react-router";
import { RouteError } from "@/components/ui/display/route-error";
import { ReconnectQueue } from "@/modules/reconnect/components/reconnect-queue";
import { ReconnectSkeleton } from "@/modules/reconnect/components/reconnect-skeleton";
import { needsAuthQuery } from "@/modules/sources/api/sources.api";

export const Route = createFileRoute("/_app/connectors/reconnect")({
  loader: ({ context }) => context.queryClient.ensureQueryData(needsAuthQuery),
  pendingComponent: ReconnectSkeleton,
  errorComponent: RouteError,
  component: ReconnectQueue,
});
