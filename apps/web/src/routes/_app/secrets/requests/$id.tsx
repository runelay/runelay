import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { RouteError } from "@/components/ui/display/route-error";
import { secretRequestQuery } from "@/modules/secrets/api/secret-requests.api";
import { SecretRequestCard } from "@/modules/secrets/components/secret-request-card";
import { SecretRequestSkeleton } from "@/modules/secrets/components/secret-request-skeleton";

const CENTERED = "flex min-h-[calc(100dvh-10rem)] items-center justify-center";

export const Route = createFileRoute("/_app/secrets/requests/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(secretRequestQuery(params.id)),
  pendingComponent: SecretRequestPending,
  errorComponent: RouteError,
  component: SecretRequestPage,
});

function SecretRequestPending() {
  return (
    <div className={CENTERED}>
      <SecretRequestSkeleton />
    </div>
  );
}

function SecretRequestPage() {
  const { id } = Route.useParams();
  const { data: request } = useSuspenseQuery(secretRequestQuery(id));
  return (
    <div className={CENTERED}>
      <SecretRequestCard key={id} request={request} />
    </div>
  );
}
