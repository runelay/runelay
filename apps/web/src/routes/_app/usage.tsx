import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageHeader } from "@/components/ui/display/page-header";
import { RouteError } from "@/components/ui/display/route-error";
import { useT } from "@/lib/i18n";
import { searchValidator } from "@/lib/search-params";
import { activityUsageQuery, usageFilterOf } from "@/modules/activity/api/activity-usage.api";
import { UsagePanel } from "@/modules/activity/components/usage-panel";
import { UsageSkeleton } from "@/modules/activity/components/usage-skeleton";
import { usageAccessOf } from "@/modules/activity/utils/activity-access";
import { usageSearchOf } from "@/modules/activity/utils/activity-search";
import { meQuery } from "@/modules/auth/api/session.api";
import { teamQuery } from "@/modules/teams/api/teams.api";

export const Route = createFileRoute("/_app/usage")({
  validateSearch: searchValidator(usageSearchOf),
  loaderDeps: ({ search }) => search,
  loader: ({ context: { queryClient }, deps }) => {
    const me = queryClient.getQueryData(meQuery.queryKey);
    const { canSeeMembers, allowed } = usageAccessOf(usageFilterOf(deps), me?.organization.permissions);
    void queryClient.prefetchInfiniteQuery(activityUsageQuery(allowed));
    if (canSeeMembers) void queryClient.prefetchQuery(teamQuery({ query: "", status: "member" }));
  },
  pendingComponent: UsageSkeleton,
  errorComponent: RouteError,
  component: UsagePage,
});

function UsagePage() {
  const t = useT();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  return (
    <section className="@container flex flex-col gap-5">
      <PageHeader title={t("activity.usage.title")} description={t("activity.usage.description")} />
      <UsagePanel
        filter={usageFilterOf(search)}
        onChange={(next) => navigate({ search: (prev) => ({ ...prev, ...next }), replace: true })}
      />
    </section>
  );
}
