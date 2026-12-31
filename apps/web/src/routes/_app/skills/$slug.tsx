import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { RouteError } from "@/components/ui/display/route-error";
import { capabilities } from "@/modules/knowledge/api";
import { detailSearch } from "@/modules/knowledge/detail-tab";
import { skillQuery } from "@/modules/skills/api/skills.api";
import { SkillDetail } from "@/modules/skills/components/skill-detail";
import { SkillDetailSkeleton } from "@/modules/skills/components/skill-detail-skeleton";

export const Route = createFileRoute("/_app/skills/$slug")({
  validateSearch: detailSearch,
  loader: ({ context: { queryClient }, params }) =>
    Promise.all([queryClient.ensureQueryData(skillQuery(params.slug)), queryClient.prefetchQuery(capabilities)]),
  pendingComponent: SkillDetailSkeleton,
  errorComponent: RouteError,
  component: SkillPage,
});

function SkillPage() {
  const { slug } = Route.useParams();
  const { tab = "content" } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: skill } = useSuspenseQuery(skillQuery(slug));
  return (
    <SkillDetail
      key={slug}
      skill={skill}
      tab={tab}
      onTab={(next) => void navigate({ search: { tab: next === "content" ? undefined : next }, replace: true })}
    />
  );
}
