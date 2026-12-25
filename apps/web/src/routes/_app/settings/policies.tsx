import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { PageHeader } from "@/components/ui/display/page-header";
import { RouteError } from "@/components/ui/display/route-error";
import { useT } from "@/lib/i18n";
import { policiesQuery } from "@/modules/policies/api/policies.api";
import { PoliciesSkeleton } from "@/modules/policies/components/policies-skeleton";
import { PolicyDialog } from "@/modules/policies/components/policy-dialog";
import { PolicyList } from "@/modules/policies/components/policy-list";
import { useCan } from "@/modules/teams/hooks/use-can";

export const Route = createFileRoute("/_app/settings/policies")({
  loader: ({ context }) => context.queryClient.ensureQueryData(policiesQuery),
  pendingComponent: PoliciesSkeleton,
  errorComponent: RouteError,
  component: PoliciesPage,
});

function PoliciesPage() {
  const t = useT();
  const { data: policies } = useSuspenseQuery(policiesQuery);
  const canManage = useCan("policies.manage");
  const [creating, setCreating] = useState(false);

  return (
    <section className="flex flex-col gap-5">
      <PageHeader
        title={t("policies.title")}
        description={canManage ? t("policies.description") : `${t("policies.description")} ${t("policies.readOnly")}`}
        actions={
          canManage && (
            <Button size="sm" onClick={() => setCreating(true)}>
              <HugeiconsIcon icon={Add01Icon} strokeWidth={1.8} />
              {t("policies.newPolicy")}
            </Button>
          )
        }
      />
      <PolicyList policies={policies} editable={canManage} />
      {canManage && <PolicyDialog open={creating} onOpenChange={setCreating} />}
    </section>
  );
}
