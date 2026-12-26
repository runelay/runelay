import type { SecretRequestView } from "@runelay/shared";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { VisibleText } from "@/components/ui/display/visible-text";
import { useT } from "@/lib/i18n";
import { revealHidden } from "@/lib/visible-text";
import { meQuery } from "@/modules/auth/api/session.api";
import { SecretDetailBody } from "./secret-detail-body";
import { SecretRequestCard } from "./secret-request-card";
import { SecretTypeTile } from "./secret-type-tile";

export function SecretRequestPane({ request }: { request: SecretRequestView }) {
  const t = useT();
  const navigate = useNavigate();
  const { data: me } = useSuspenseQuery(meQuery);
  const { approval, purpose, status } = request;
  const granting = status === "pending" || status === "approved";
  const mode = purpose === "share" ? "share" : approval;
  const scope = granting && mode !== "never" ? t(`secrets.request.scope.${mode}`) : null;
  const organization = me.organizations.length > 1 ? request.organizationName : null;
  const vault = t("secrets.detail.vaultMeta", { name: request.vaultName ?? t("secrets.vaults.personal") });

  return (
    <SecretDetailBody
      tile={<SecretTypeTile type="key" size="lg" />}
      title={<VisibleText text={request.secretName} />}
      subtitle={revealHidden([vault, scope, organization].filter(Boolean).join(" · "))}
      onBack={() => navigate({ to: "/secrets/requests" })}
    >
      <div className="flex flex-1 items-center justify-center py-6 lg:pb-16">
        <SecretRequestCard key={request.id} request={request} />
      </div>
    </SecretDetailBody>
  );
}
