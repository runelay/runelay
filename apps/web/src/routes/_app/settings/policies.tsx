import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { PageFrame } from "@/components/ui/display/page-frame";
import { RouteError } from "@/components/ui/display/route-error";
import { SegmentedControl } from "@/components/ui/display/segmented-control";
import { Select } from "@/components/ui/form/select";
import { useT } from "@/lib/i18n";
import { type RawSearch, searchEnum, searchValidator } from "@/lib/search-params";
import { approvalsQuery } from "@/modules/approvals/api/approvals.api";
import { ApprovalList } from "@/modules/approvals/components/approval-list";
import { policiesQuery } from "@/modules/policies/api/policies.api";
import { AgentGovernanceSetting } from "@/modules/policies/components/agent-governance-setting";
import { PoliciesSkeleton } from "@/modules/policies/components/policies-skeleton";
import { PolicyDialog } from "@/modules/policies/components/policy-dialog";
import { PolicyList } from "@/modules/policies/components/policy-list";
import { SecretBox } from "@/modules/secrets/components/secret-box";
import { agentSettingsQuery } from "@/modules/settings/api/agent-settings.api";
import { shareSettingsQuery } from "@/modules/shares/api/shares.api";
import { ShareLinksSetting } from "@/modules/shares/components/share-links-setting";
import { useCan } from "@/modules/teams/hooks/use-can";

const TABS = ["rules", "requests"] as const;
const STATUSES = ["pending", "history"] as const;

type PolicyTab = (typeof TABS)[number];

const validateSearch = searchValidator((search: RawSearch) => ({
  tab: searchEnum(TABS, search.tab),
  status: searchEnum(STATUSES, search.status),
}));

export const Route = createFileRoute("/_app/settings/policies")({
  validateSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps: { tab, status = "pending" } }) => {
    if (tab === "requests") void context.queryClient.prefetchInfiniteQuery(approvalsQuery(status));
    return Promise.all([
      context.queryClient.ensureQueryData(policiesQuery),
      context.queryClient.prefetchQuery(agentSettingsQuery),
      context.queryClient.prefetchQuery(shareSettingsQuery),
    ]);
  },
  pendingComponent: PoliciesSkeleton,
  errorComponent: RouteError,
  component: PoliciesPage,
});

function PoliciesPage() {
  const t = useT();
  const { tab, status = "pending" } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: policies } = useSuspenseQuery(policiesQuery);
  const canManage = useCan("policies.manage");
  const canDecide = useCan("approvals.decide");
  const [creating, setCreating] = useState(false);
  const showsRules = canManage || !canDecide;
  const onRequests = tab === "requests" || !showsRules;

  const selectTab = (next: PolicyTab) =>
    navigate({ search: { tab: next === "rules" ? undefined : next }, replace: true });

  const selectStatus = (next: (typeof STATUSES)[number]) =>
    navigate({ search: { tab: "requests", status: next === "pending" ? undefined : next }, replace: true });

  return (
    <PageFrame
      title={t("policies.title")}
      description={showsRules ? t("policies.description") : t("approvals.description")}
    >
      <SecretBox>
        <AgentGovernanceSetting />
        <ShareLinksSetting />
      </SecretBox>
      <div className="@container flex flex-wrap items-center justify-between gap-3">
        {showsRules && (
          <SegmentedControl
            fullWidth
            className="h-11 @sm:w-44 sm:h-9"
            label={t("policies.tabs.label")}
            value={onRequests ? "requests" : "rules"}
            onChange={selectTab}
            options={TABS.map((value) => ({ value, label: t(`policies.tabs.${value}`) }))}
          />
        )}
        {canManage && !onRequests && (
          <Button className="h-11 w-full @sm:w-44 sm:h-9" onClick={() => setCreating(true)}>
            <HugeiconsIcon icon={Add01Icon} strokeWidth={1.8} />
            {t("policies.newPolicy")}
          </Button>
        )}
        {onRequests && (
          <Select
            label={t("approvals.tabs.label")}
            value={status}
            onChange={selectStatus}
            options={STATUSES.map((value) => ({ value, label: t(`approvals.tabs.${value}`) }))}
            className="h-11 w-full @sm:w-44 sm:h-9"
          />
        )}
      </div>
      {onRequests ? <ApprovalList tab={status} /> : <PolicyList policies={policies} editable={canManage} />}
      {canManage && <PolicyDialog open={creating} onOpenChange={setCreating} />}
    </PageFrame>
  );
}
