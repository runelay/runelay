import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { RouteError } from "@/components/ui/display/route-error";
import { capabilities } from "@/modules/knowledge/api";
import { detailSearch } from "@/modules/knowledge/detail-tab";
import { memoryQuery } from "@/modules/memory/api/memories.api";
import { MemoryDetail } from "@/modules/memory/components/memory-detail";
import { MemoryDetailSkeleton } from "@/modules/memory/components/memory-detail-skeleton";

export const Route = createFileRoute("/_app/memory/$slug")({
  validateSearch: detailSearch,
  loader: ({ context: { queryClient }, params }) =>
    Promise.all([queryClient.ensureQueryData(memoryQuery(params.slug)), queryClient.prefetchQuery(capabilities)]),
  pendingComponent: MemoryDetailSkeleton,
  errorComponent: RouteError,
  component: MemoryPage,
});

function MemoryPage() {
  const { slug } = Route.useParams();
  const { tab = "content" } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: memory } = useSuspenseQuery(memoryQuery(slug));
  return (
    <MemoryDetail
      key={slug}
      memory={memory}
      tab={tab}
      onTab={(next) => void navigate({ search: { tab: next === "content" ? undefined : next }, replace: true })}
    />
  );
}
