import type { SecretRequestView } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, m } from "motion/react";
import { Button } from "@/components/ui/action/button";
import { PageHeader } from "@/components/ui/display/page-header";
import { UI_SPRING } from "@/components/ui/display/spring";
import { formatDateTime } from "@/lib/format";
import { translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import {
  decideSecretRequest,
  type SecretRequestDecision,
  secretRequestQuery,
} from "@/modules/secrets/api/secret-requests.api";
import { SecretRequestMeta } from "./secret-request-meta";
import { SecretRequestOutcome } from "./secret-request-outcome";

export function SecretRequestCard({ request }: { request: SecretRequestView }) {
  const t = useT();
  const queryClient = useQueryClient();
  const { queryKey } = secretRequestQuery(request.id);

  const decide = useMutation({
    mutationFn: (decision: SecretRequestDecision) => decideSecretRequest(request.id, decision),
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: (decided) => queryClient.setQueryData(queryKey, decided),
    onError: (error) => {
      toast(translateError(error), "error");
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const running = decide.isPending ? decide.variables : null;

  return (
    <section className="flex w-full max-w-md flex-col gap-5">
      <PageHeader title={t("secrets.request.title")} description={t("secrets.request.description")} />
      <dl className="flex flex-col gap-3 rounded-xl bg-card p-4 shadow-xs">
        <SecretRequestMeta label={t("secrets.request.agent")}>
          {request.apiKeyName ?? t("secrets.form.unnamedKey")}
        </SecretRequestMeta>
        <SecretRequestMeta label={t("secrets.request.secret")}>
          <code className="font-mono font-semibold">{request.secretName}</code>
        </SecretRequestMeta>
        <SecretRequestMeta label={t("secrets.request.organization")}>{request.organizationName}</SecretRequestMeta>
        <SecretRequestMeta label={t("secrets.request.requestedAt")}>
          {formatDateTime(request.createdAt)}
        </SecretRequestMeta>
        {request.decidedAt ? (
          <SecretRequestMeta label={t("secrets.request.decidedAt")}>
            {formatDateTime(request.decidedAt)}
          </SecretRequestMeta>
        ) : (
          <SecretRequestMeta label={t("secrets.request.expiresAt")}>
            {formatDateTime(request.expiresAt)}
          </SecretRequestMeta>
        )}
      </dl>
      <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={request.status}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={UI_SPRING}
        >
          {request.status === "pending" ? (
            <div className="flex flex-col gap-4">
              <p className="text-[13px] text-pretty text-muted-foreground">
                {t(`secrets.request.scope.${request.approval}`)}
              </p>
              <div className="flex justify-end gap-2">
                <Button
                  size="lg"
                  variant="ghost"
                  loading={running === "deny"}
                  disabled={decide.isPending}
                  onClick={() => decide.mutate("deny")}
                >
                  {t("secrets.request.deny")}
                </Button>
                <Button
                  size="lg"
                  loading={running === "approve"}
                  disabled={decide.isPending}
                  onClick={() => decide.mutate("approve")}
                >
                  {t("secrets.request.authorize")}
                </Button>
              </div>
            </div>
          ) : (
            <SecretRequestOutcome status={request.status} />
          )}
        </m.div>
      </AnimatePresence>
    </section>
  );
}
