import type { SecretRequestView } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { AnimatedHeight } from "@/components/layout/animated-height";
import { Button } from "@/components/ui/action/button";
import { translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import {
  decideSecretRequest,
  type SecretRequestDecision,
  secretRequestQuery,
} from "@/modules/secrets/api/secret-requests.api";
import { SecretRequestItem } from "./secret-request-item";
import { SecretRequestMarks } from "./secret-request-marks";
import { SecretRequestSentence } from "./secret-request-sentence";
import { SecretRequestSwap } from "./secret-request-swap";

const TITLE_ID = "secret-request-title";

export function SecretRequestCard({ request }: { request: SecretRequestView }) {
  const t = useT();
  const queryClient = useQueryClient();
  const card = useRef<HTMLElement>(null);
  const { queryKey } = secretRequestQuery(request.id);
  const { status } = request;
  const agent = request.apiKeyName ?? t("secrets.request.unnamedAgent");

  const decide = useMutation({
    mutationFn: (decision: SecretRequestDecision) => decideSecretRequest(request.id, decision),
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: (decided) => {
      queryClient.setQueryData(queryKey, decided);
      card.current?.focus();
    },
    onError: (error) => {
      toast(translateError(error), "error");
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const running = decide.isPending ? decide.variables : null;

  return (
    <section
      ref={card}
      tabIndex={-1}
      aria-labelledby={TITLE_ID}
      className="w-full max-w-100 rounded-xl bg-muted shadow-lg outline-none"
    >
      <AnimatedHeight>
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <h1 id={TITLE_ID} aria-live="polite" className="text-center text-[17px] font-semibold tracking-[-0.01em]">
            <SecretRequestSwap state={status}>{t(`secrets.request.${status}.title`)}</SecretRequestSwap>
          </h1>
          <SecretRequestMarks agent={agent} status={status} />
          <SecretRequestSwap state={status}>
            <SecretRequestSentence agent={agent} status={status} />
          </SecretRequestSwap>
          <SecretRequestItem request={request} />
          <div aria-live="polite">
            <SecretRequestSwap state={status}>
              {status === "pending" ? (
                <div className="flex items-center justify-between gap-4">
                  <Button
                    size="lg"
                    variant="glass"
                    className="h-11 sm:h-9"
                    loading={running === "deny"}
                    disabled={decide.isPending}
                    onClick={() => decide.mutate("deny")}
                  >
                    {t("secrets.request.deny")}
                  </Button>
                  <Button
                    size="lg"
                    className="h-11 sm:h-9"
                    loading={running === "approve"}
                    disabled={decide.isPending}
                    onClick={() => decide.mutate("approve")}
                  >
                    {t("secrets.request.authorize")}
                  </Button>
                </div>
              ) : (
                <p className="text-center text-[13px] text-balance text-muted-foreground">
                  {t(`secrets.request.${status}.hint`)}
                </p>
              )}
            </SecretRequestSwap>
          </div>
        </div>
      </AnimatedHeight>
    </section>
  );
}
