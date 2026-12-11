import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ListSkeleton } from "@/components/ui/display/list-skeleton";
import { RouteError } from "@/components/ui/display/route-error";
import { approvalQuery } from "@/modules/approvals/api/approvals.api";
import { ApprovalDetail } from "@/modules/approvals/components/approval-detail";

export const Route = createFileRoute("/_app/approvals/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(approvalQuery(params.id)),
  pendingComponent: ListSkeleton,
  errorComponent: RouteError,
  component: ApprovalPage,
});

function ApprovalPage() {
  const { id } = Route.useParams();
  const { data: approval } = useSuspenseQuery(approvalQuery(id));
  return <ApprovalDetail approval={approval} />;
}
