import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { secretRequestsQuery } from "@/modules/secrets/api/secret-requests.api";
import { SecretRequestPane } from "@/modules/secrets/components/secret-request-pane";

export const Route = createFileRoute("/_app/secrets/requests/")({
  component: FirstSecretRequest,
});

function FirstSecretRequest() {
  const { data } = useSuspenseQuery(secretRequestsQuery);
  const [first] = data.items;
  return first && <SecretRequestPane request={first} />;
}
