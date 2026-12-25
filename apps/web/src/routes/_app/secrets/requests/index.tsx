import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { secretRequestsQuery } from "@/modules/secrets/api/secret-requests.api";
import { SecretRequestPane } from "@/modules/secrets/components/secret-request-pane";
import { SecretRequestSkeleton } from "@/modules/secrets/components/secret-request-skeleton";

export const Route = createFileRoute("/_app/secrets/requests/")({
  pendingComponent: SecretRequestSkeleton,
  component: FirstSecretRequest,
});

function FirstSecretRequest() {
  const { data } = useSuspenseQuery(secretRequestsQuery);
  const [first] = data.items;
  return first && <SecretRequestPane request={first} />;
}
