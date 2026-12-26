import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { RouteError } from "@/components/ui/display/route-error";
import { useT } from "@/lib/i18n";
import { type RawSearch, searchEnum, searchValidator } from "@/lib/search-params";
import { activityCallsQuery, callsFilterOf } from "@/modules/activity/api/activity-calls.api";
import { ActivityFilters } from "@/modules/activity/components/activity-filters";
import { ActivityList } from "@/modules/activity/components/activity-list";
import { ActivitySkeleton } from "@/modules/activity/components/activity-skeleton";
import { ActivityStats } from "@/modules/activity/components/activity-stats";
import { KeyActivityHeading } from "@/modules/activity/components/key-activity-heading";
import { KeyActivityStats } from "@/modules/activity/components/key-activity-stats";
import { KeyEventList } from "@/modules/activity/components/key-event-list";
import { LiveBadge } from "@/modules/activity/components/live-badge";
import { ScopeNote } from "@/modules/activity/components/scope-note";
import { ACTIVITY_REFRESH_MS } from "@/modules/activity/constants/activity-filters.constants";
import type { ActivityFiltersChange, ActivityKind } from "@/modules/activity/types/activity.types";
import { callsAccessOf } from "@/modules/activity/utils/activity-access";
import { callsSearchOf, usageSearchOf } from "@/modules/activity/utils/activity-search";
import { agentLogo } from "@/modules/activity/utils/agent-logo";
import { eventFilterOf } from "@/modules/activity/utils/event-filter";
import { shortKeyId } from "@/modules/activity/utils/key-label";
import { apiKeysQuery } from "@/modules/api-keys/api/api-keys.api";
import { meQuery } from "@/modules/auth/api/session.api";
import { teamQuery } from "@/modules/teams/api/teams.api";
import { useCan, usePermissions } from "@/modules/teams/hooks/use-can";

const validateSearch = searchValidator((search: RawSearch) => ({
  ...usageSearchOf(search),
  ...callsSearchOf(search),
  tab: searchEnum(["usage"], search.tab),
}));

export const Route = createFileRoute("/_app/activity")({
  validateSearch,
  beforeLoad: ({ search: { tab, memberId, query, days, groupBy, sort } }) => {
    if (tab === "usage")
      throw redirect({ to: "/usage", search: { memberId, query, days, groupBy, sort }, replace: true });
  },
  loaderDeps: ({ search }) => callsFilterOf(search),
  loader: ({ context: { queryClient }, deps }) => {
    const me = queryClient.getQueryData(meQuery.queryKey);
    const { canSeeMembers, allowed } = callsAccessOf(deps, me?.organization.permissions);
    void queryClient.prefetchInfiniteQuery(activityCallsQuery(allowed));
    if (canSeeMembers) void queryClient.prefetchQuery(teamQuery({ query: "", status: "member" }));
    return queryClient.ensureQueryData(apiKeysQuery);
  },
  pendingComponent: ActivitySkeleton,
  errorComponent: RouteError,
  component: ActivityPage,
});

function ActivityPage() {
  const t = useT();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { canSeeMembers, allowed: filter } = callsAccessOf(callsFilterOf(search), usePermissions());
  const filtered = Object.values(filter).some(Boolean);

  const { data: me } = useQuery(meQuery);
  const { data: keys = [] } = useQuery({ ...apiKeysQuery, refetchInterval: ACTIVITY_REFRESH_MS });
  const { data: calls } = useInfiniteQuery(activityCallsQuery(filter));
  const canManageKeys = useCan("apiKeys.manage");
  const key = keys.find(({ id }) => id === filter.keyId);
  const canInspect = key !== undefined && (canManageKeys || (key.ownerId !== null && key.ownerId === me?.user.id));
  const kind: ActivityKind = (canInspect && search.kind) || "tools";
  const [latest] = calls?.pages[0]?.items ?? [];
  const revokedName = latest?.keyRevoked ? latest.keyName : null;
  const removedTitle = revokedName
    ? t("activity.key.revokedTitle", { name: revokedName })
    : t("activity.key.removedTitle");

  const change = (next: ActivityFiltersChange) => navigate({ search: (prev) => ({ ...prev, ...next }), replace: true });

  return (
    <section className="@container flex flex-col gap-5">
      {filter.keyId ? (
        <KeyActivityHeading
          title={key ? t("activity.key.title", { name: key.name ?? t("apiKeys.unnamed") }) : removedTitle}
          description={
            key
              ? t(canInspect ? "activity.key.description" : "activity.key.toolsDescription")
              : t("activity.key.id", { id: shortKeyId(filter.keyId) })
          }
          logo={agentLogo(key?.name ?? revokedName ?? "")}
          badge={<LiveBadge />}
          onClear={() => change({ keyId: undefined, kind: undefined })}
        />
      ) : (
        <header className="flex flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <h1 className="text-lg font-semibold">{t("activity.title")}</h1>
            <LiveBadge />
          </div>
          <p className="text-[13px] text-pretty text-muted-foreground">{t("activity.description")}</p>
        </header>
      )}
      <ScopeNote area="calls" canSeeMembers={canSeeMembers} />
      {kind !== "tools" && filter.keyId ? (
        <KeyActivityStats keyId={filter.keyId} filter={eventFilterOf(kind, filter)} />
      ) : (
        <ActivityStats filter={filter} />
      )}
      <ActivityFilters
        filter={filter}
        kind={kind}
        canChooseKind={canInspect}
        canSeeMembers={canSeeMembers}
        onChange={change}
      />
      {kind !== "tools" && filter.keyId ? (
        <KeyEventList keyId={filter.keyId} filter={eventFilterOf(kind, filter)} />
      ) : (
        <ActivityList filter={filter} filtered={filtered} canSeeMembers={canSeeMembers} />
      )}
    </section>
  );
}
