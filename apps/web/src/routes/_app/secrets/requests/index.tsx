import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { secretRequestsQuery } from "@/modules/secrets/api/secret-requests.api";
import { SecretRequestPane } from "@/modules/secrets/components/secret-request-pane";
import { SecretRequestsSkeleton } from "@/modules/secrets/components/secret-requests-skeleton";

export const Route = createFileRoute("/_app/secrets/requests/")({
  pendingComponent: SecretRequestsSkeleton,
  component: FirstSecretRequest,
});

function FirstSecretRequest() {
  const { data } = useSuspenseQuery(secretRequestsQuery);
  const [first] = data.items;
  return first && <SecretRequestPane request={first} />;
}
