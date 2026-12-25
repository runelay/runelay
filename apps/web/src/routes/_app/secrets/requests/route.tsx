import { Clock01Icon } from "@hugeicons/core-free-icons";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet, useParams } from "@tanstack/react-router";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { RouteError } from "@/components/ui/display/route-error";
import { useT } from "@/lib/i18n";
import { secretRequestQuery, secretRequestsQuery } from "@/modules/secrets/api/secret-requests.api";
import { SecretEmpty } from "@/modules/secrets/components/secret-empty";
import { SecretFrame } from "@/modules/secrets/components/secret-frame";
import { SecretRequestList } from "@/modules/secrets/components/secret-request-list";
import { SecretRequestsSkeleton } from "@/modules/secrets/components/secret-requests-skeleton";

export const Route = createFileRoute("/_app/secrets/requests")({
  loader: ({ context }) => context.queryClient.ensureQueryData(secretRequestsQuery),
  pendingComponent: SecretRequestsSkeleton,
  errorComponent: RouteError,
  component: SecretRequestsLayout,
});

function SecretRequestsLayout() {
  const t = useT();
  const { id } = useParams({ strict: false });
  const {
    data: { items },
  } = useSuspenseQuery(secretRequestsQuery);
  const { data: opened, isError } = useQuery({ ...secretRequestQuery(id ?? ""), enabled: Boolean(id) });
  const decided = id && !items.some((request) => request.id === id) ? opened : undefined;

  return (
    <SecretFrame
      listLabel={t("secrets.requests.label")}
      detailLabel={t("secrets.requests.title")}
      opened={Boolean(id)}
      empty={
        items.length > 0 ? undefined : id && isError ? (
          <Outlet />
        ) : id ? undefined : (
          <SecretEmpty
            icon={<GlassTile icon={Clock01Icon} color="gray" size="lg" />}
            title={t("secrets.requests.emptyTitle")}
            description={t("secrets.requests.emptyDescription")}
          />
        )
      }
      list={
        <SecretRequestList waiting={items} decided={decided} selectedId={id ?? items[0]?.id} opened={Boolean(id)} />
      }
      detail={<Outlet />}
    />
  );
}
