import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ListSkeleton } from "@/components/ui/display/list-skeleton";
import { RouteError } from "@/components/ui/display/route-error";
import { secretRequestQuery } from "@/modules/secrets/api/secret-requests.api";
import { SecretRequestCard } from "@/modules/secrets/components/secret-request-card";

export const Route = createFileRoute("/_app/secrets/requests/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(secretRequestQuery(params.id)),
  pendingComponent: ListSkeleton,
  errorComponent: RouteError,
  component: SecretRequestPage,
});

function SecretRequestPage() {
  const { id } = Route.useParams();
  const { data: request } = useSuspenseQuery(secretRequestQuery(id));
  return <SecretRequestCard key={id} request={request} />;
}
