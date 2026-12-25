import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { RouteError } from "@/components/ui/display/route-error";
import { memoryQuery } from "@/modules/memory/api/memories.api";
import { MemoryDetail } from "@/modules/memory/components/memory-detail";
import { MemoryDetailSkeleton } from "@/modules/memory/components/memory-detail-skeleton";

export const Route = createFileRoute("/_app/memory/$slug")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(memoryQuery(params.slug)),
  pendingComponent: MemoryDetailSkeleton,
  errorComponent: RouteError,
  component: MemoryPage,
});

function MemoryPage() {
  const { slug } = Route.useParams();
  const { data: memory } = useSuspenseQuery(memoryQuery(slug));
  return <MemoryDetail memory={memory} />;
}
