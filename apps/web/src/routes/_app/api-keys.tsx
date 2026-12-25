import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { PageHeader } from "@/components/ui/display/page-header";
import { RouteError } from "@/components/ui/display/route-error";
import { useT } from "@/lib/i18n";
import { apiKeysQuery } from "@/modules/api-keys/api/api-keys.api";
import { ApiKeyList } from "@/modules/api-keys/components/api-key-list";
import { ApiKeysSkeleton } from "@/modules/api-keys/components/api-keys-skeleton";
import { CreateApiKeyDialog } from "@/modules/api-keys/components/create-api-key-dialog";

export const Route = createFileRoute("/_app/api-keys")({
  loader: ({ context }) => context.queryClient.ensureQueryData(apiKeysQuery),
  pendingComponent: ApiKeysSkeleton,
  errorComponent: RouteError,
  component: ApiKeysPage,
});

function ApiKeysPage() {
  const t = useT();
  const { data: apiKeys } = useSuspenseQuery(apiKeysQuery);
  const [creating, setCreating] = useState(false);

  return (
    <section className="flex flex-col gap-5">
      <PageHeader
        title={t("apiKeys.title")}
        description={t("apiKeys.description")}
        actions={
          <Button onClick={() => setCreating(true)} size="sm">
            <HugeiconsIcon icon={Add01Icon} strokeWidth={1.8} />
            {t("apiKeys.newKey")}
          </Button>
        }
      />
      <ApiKeyList apiKeys={apiKeys} />
      <CreateApiKeyDialog open={creating} onOpenChange={setCreating} />
    </section>
  );
}
