import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { RouteError } from "@/components/ui/display/route-error";
import { approvalQuery } from "@/modules/approvals/api/approvals.api";
import { ApprovalDetail } from "@/modules/approvals/components/approval-detail";
import { ApprovalDetailSkeleton } from "@/modules/approvals/components/approval-detail-skeleton";

export const Route = createFileRoute("/_app/approvals/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(approvalQuery(params.id)),
  pendingComponent: ApprovalDetailSkeleton,
  errorComponent: RouteError,
  component: ApprovalPage,
});

function ApprovalPage() {
  const { id } = Route.useParams();
  const { data: approval } = useSuspenseQuery(approvalQuery(id));
  return <ApprovalDetail approval={approval} />;
}
