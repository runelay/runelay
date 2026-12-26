import type { SecretRequestView } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef } from "react";
import { AnimatedHeight } from "@/components/layout/animated-height";
import { Button } from "@/components/ui/action/button";
import { HostBlock } from "@/components/ui/display/host-block";
import { translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import {
  decideSecretRequest,
  type SecretRequestDecision,
  secretRequestQuery,
  secretRequestsQuery,
} from "@/modules/secrets/api/secret-requests.api";
import { SecretRequestMarks } from "./secret-request-marks";
import { SecretRequestSentence } from "./secret-request-sentence";
import { SecretRequestSwap } from "./secret-request-swap";

const TITLE_ID = "secret-request-title";

export function SecretRequestCard({ request }: { request: SecretRequestView }) {
  const t = useT();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const card = useRef<HTMLElement>(null);
  const { queryKey } = secretRequestQuery(request.id);
  const { status, destination } = request;
  const linking = request.purpose === "share";
  const copy = linking
    ? (`secrets.request.share.${status}` as const)
    : destination
      ? (`secrets.request.send.${status}` as const)
      : (`secrets.request.${status}` as const);
  const agent = request.apiKeyName ?? t("secrets.request.unnamedAgent");
  const sharing = request.destinationShared && (status === "pending" || status === "approved");
  const names = { agent, secret: request.secretName, host: destination ?? "" };

  const decide = useMutation({
    mutationFn: (decision: SecretRequestDecision) => decideSecretRequest(request.id, decision),
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: (decided) => {
      queryClient.setQueryData(queryKey, decided);
      void queryClient.invalidateQueries({ queryKey: secretRequestsQuery.queryKey });
      void navigate({ to: "/secrets/requests/$id", params: { id: request.id }, replace: true });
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
      className="-mx-3 w-[calc(100%+1.5rem)] max-w-106 shrink-0 outline-none"
    >
      <AnimatedHeight>
        <div className="flex flex-col gap-5 px-3 pb-6">
          <h1
            id={TITLE_ID}
            aria-live="polite"
            className="text-center text-[17px] font-semibold tracking-[-0.01em] text-balance wrap-anywhere"
          >
            <SecretRequestSwap state={status}>
              <SecretRequestSentence text={t(`${copy}.title`)} names={names} />
            </SecretRequestSwap>
          </h1>
          <SecretRequestMarks agent={agent} status={status} sending={linking || Boolean(destination)} />
          <SecretRequestSwap state={status}>
            <p className="text-center text-[15px] text-balance wrap-anywhere">
              <SecretRequestSentence text={t(`${copy}.sentence`)} names={names} />
            </p>
          </SecretRequestSwap>
          {linking && (
            <p className="text-center text-[13px] text-balance text-muted-foreground">
              {t("secrets.request.shareNote")}
            </p>
          )}
          {destination && (
            <HostBlock
              label={t("secrets.request.destination")}
              host={destination}
              note={sharing ? t("secrets.request.destinationShared") : null}
            />
          )}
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
