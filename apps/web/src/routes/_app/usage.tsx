import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { PageHeader } from "@/components/ui/display/page-header";
import { RouteError } from "@/components/ui/display/route-error";
import { SegmentedControl } from "@/components/ui/display/segmented-control";
import { useT } from "@/lib/i18n";
import { searchValidator } from "@/lib/search-params";
import { activityUsageQuery, usageFilterOf } from "@/modules/activity/api/activity-usage.api";
import { UsagePanel } from "@/modules/activity/components/usage-panel";
import { UsageSkeleton } from "@/modules/activity/components/usage-skeleton";
import { usageAccessOf } from "@/modules/activity/utils/activity-access";
import { usageSearchOf } from "@/modules/activity/utils/activity-search";
import { usageDescription } from "@/modules/activity/utils/usage-description";
import { meQuery } from "@/modules/auth/api/session.api";
import { InsightsSkeleton } from "@/modules/knowledge/insights-skeleton";
import { searchMonth } from "@/modules/knowledge/moved-address";
import { teamQuery } from "@/modules/teams/api/teams.api";

const Insights = lazy(() => import("@/modules/knowledge/insights").then((module) => ({ default: module.Insights })));

const validateSearch = searchValidator(usageSearchOf);

export const Route = createFileRoute("/_app/usage")({
  validateSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context: { queryClient }, deps }) => {
    if (deps.view) return;
    const me = queryClient.getQueryData(meQuery.queryKey);
    const { canSeeMembers, allowed } = usageAccessOf(usageFilterOf(deps), me?.organization.permissions);
    if (deps.groupBy !== "memory") void queryClient.prefetchInfiniteQuery(activityUsageQuery(allowed));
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
  const { view = "usage" } = search;
  const change = (next: Partial<typeof search>) =>
    void navigate({ search: (prev) => ({ ...prev, ...next }), replace: true });

  return (
    <section className="@container flex flex-col gap-5">
      <PageHeader
        title={t("activity.usage.title")}
        description={t(usageDescription(search))}
        actions={
          <SegmentedControl
            label={t("activity.usage.title")}
            value={view}
            options={[
              { value: "usage", label: t("activity.usage.title") },
              { value: "insights", label: t("knowledge.insights") },
            ]}
            onChange={(next) => change({ view: next === "insights" ? next : undefined, days: undefined })}
          />
        }
      />
      {view === "insights" ? (
        <Suspense fallback={<InsightsSkeleton />}>
          <Insights days={searchMonth(search.days)} onDays={(days) => change({ days })} />
        </Suspense>
      ) : (
        <UsagePanel search={search} onChange={change} />
      )}
    </section>
  );
}
