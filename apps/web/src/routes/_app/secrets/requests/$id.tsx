import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { RouteError } from "@/components/ui/display/route-error";
import { ApiError } from "@/lib/api-client";
import { secretRequestQuery } from "@/modules/secrets/api/secret-requests.api";
import { SecretRequestGone } from "@/modules/secrets/components/secret-request-gone";
import { SecretRequestPane } from "@/modules/secrets/components/secret-request-pane";
import { SecretRequestSkeleton } from "@/modules/secrets/components/secret-request-skeleton";

export const Route = createFileRoute("/_app/secrets/requests/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(secretRequestQuery(params.id)),
  pendingComponent: SecretRequestSkeleton,
  errorComponent: SecretRequestFailed,
  component: SecretRequestPage,
});

function SecretRequestFailed(props: ErrorComponentProps) {
  if (props.error instanceof ApiError && props.error.status === 404) return <SecretRequestGone />;
  return (
    <div className="p-4">
      <RouteError {...props} />
    </div>
  );
}

function SecretRequestPage() {
  const { id } = Route.useParams();
  const { data: request } = useSuspenseQuery(secretRequestQuery(id));
  return <SecretRequestPane request={request} />;
}
