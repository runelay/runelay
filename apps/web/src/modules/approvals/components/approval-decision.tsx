import type { ApprovalView } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, m } from "motion/react";
import { useRef } from "react";
import { Button } from "@/components/ui/action/button";
import { formatDateTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useDecideApproval } from "@/modules/approvals/hooks/use-decide-approval";
import { meQuery } from "@/modules/auth/api/session.api";

const FADE = { duration: 0.15, ease: [0.2, 0, 0, 1] } as const;

export function ApprovalDecision({ approval }: { approval: ApprovalView }) {
  const t = useT();
  const panel = useRef<HTMLElement>(null);
  const { data: me } = useQuery(meQuery);
  const serviceQuestion = approval.question !== undefined;
  const canDecide = serviceQuestion
    ? Boolean(me && me.user.id === approval.requestedBy)
    : me?.organization.permissions.includes("approvals.decide");
  const { decide, running } = useDecideApproval(approval.id, serviceQuestion, () => panel.current?.focus());
  const { status, expiresAt } = approval;
  const state = status === "pending" && !canDecide ? "waiting" : status;

  return (
    <section
      ref={panel}
      tabIndex={-1}
      aria-label={t("approvals.decision.label")}
      className="rounded-xl bg-muted/60 p-4 outline-none dark:bg-card"
    >
      <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={state}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={FADE}
          className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <p role="status" className="text-[13px] text-pretty text-muted-foreground">
            {serviceQuestion && state === "waiting"
              ? t("approvals.decision.ownerOnly")
              : t(`approvals.decision.hint.${state}`, {
                  date: formatDateTime(expiresAt),
                  permission: t("teams.permissions.approvals.decide.label"),
                })}
          </p>
          {state === "pending" && (
            <div className="flex shrink-0 gap-2 max-sm:*:flex-1">
              <Button
                size="lg"
                variant="glass"
                className="h-11 sm:h-9"
                loading={running === "deny"}
                disabled={running !== null}
                onClick={() => decide("deny")}
              >
                {t("approvals.decision.deny")}
              </Button>
              <Button
                size="lg"
                className="h-11 sm:h-9"
                loading={running === "approve"}
                disabled={running !== null}
                onClick={() => decide("approve")}
              >
                {t(serviceQuestion ? "approvals.decision.allowOnce" : "approvals.decision.approve")}
              </Button>
            </div>
          )}
        </m.div>
      </AnimatePresence>
    </section>
  );
}
