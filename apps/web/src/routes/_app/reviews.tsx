import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { proposalSearch } from "@/modules/knowledge/proposal-search";
import { ProposalSkeleton } from "@/modules/knowledge/proposal-skeleton";
import { Proposals } from "@/modules/knowledge/proposals";

export const Route = createFileRoute("/_app/reviews")({
  validateSearch: proposalSearch,
  pendingComponent: ProposalSkeleton,
  component: ReviewsPage,
});

function ReviewsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  return (
    <Proposals
      search={search}
      onChange={(fields) => void navigate({ search: (prev) => ({ ...prev, ...fields }), replace: true })}
    />
  );
}
