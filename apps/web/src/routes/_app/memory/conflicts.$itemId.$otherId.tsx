import { createFileRoute } from "@tanstack/react-router";
import { ConflictPairSkeleton } from "@/modules/knowledge/conflict-pair-skeleton";
import { ConflictResolution } from "@/modules/knowledge/conflict-resolution";
import { conflictSearch } from "@/modules/knowledge/conflict-search";

export const Route = createFileRoute("/_app/memory/conflicts/$itemId/$otherId")({
  validateSearch: conflictSearch,
  pendingComponent: ConflictPairSkeleton,
  component: ConflictPage,
});

function ConflictPage() {
  return <ConflictResolution ids={Route.useParams()} search={Route.useSearch()} />;
}
