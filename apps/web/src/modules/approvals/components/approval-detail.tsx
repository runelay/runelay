import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ApprovalView } from "@runelay/shared";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { formatDateTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { personLabel } from "./approval-person";
import { ApprovalStatusBadge } from "./approval-status-badge";

function MetaRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2 text-[13px]">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate text-right">{children}</dd>
    </div>
  );
}

export function ApprovalDetail({ approval }: { approval: ApprovalView }) {
  const t = useT();
  const pending = approval.status === "pending";

  return (
    <section className="flex max-w-2xl flex-col gap-5">
      <Link
        to="/approvals"
        className="flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground transition-colors duration-200 hover:text-foreground"
      >
        <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={1.8} />
        {t("approvals.detail.back")}
      </Link>
      <header className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h1 className="truncate font-mono text-lg font-semibold">
            {approval.source}.{approval.tool}
          </h1>
          <p className="text-[13px] text-muted-foreground">
            {approval.policyName ?? t("approvals.detail.deletedPolicy")}
          </p>
        </div>
        <ApprovalStatusBadge status={approval.status} />
      </header>

      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium">{t("approvals.detail.arguments")}</span>
        <pre className="max-h-[45dvh] overflow-auto rounded-xl bg-card p-4 font-mono text-[12px] leading-relaxed break-words whitespace-pre-wrap shadow-xs">
          {JSON.stringify(approval.args, null, 2)}
        </pre>
      </div>

      <dl className="flex flex-col divide-y divide-border/60 rounded-xl bg-card px-4 py-1 shadow-xs">
        <MetaRow label={t("approvals.detail.policy")}>
          {approval.policyName ?? t("approvals.detail.deletedPolicy")}
        </MetaRow>
        <MetaRow label={t("approvals.detail.requestedBy")}>
          {personLabel(approval.requesterName, approval.requesterEmail)}
        </MetaRow>
        <MetaRow label={t("approvals.detail.apiKey")}>
          {approval.apiKeyName ??
            (approval.apiKeyId ? <code className="font-mono text-xs">{approval.apiKeyId}</code> : t("approvals.noKey"))}
        </MetaRow>
        <MetaRow label={t("approvals.detail.requestedAt")}>{formatDateTime(approval.createdAt)}</MetaRow>
        {(pending || approval.status === "approved") && (
          <MetaRow label={t("approvals.detail.expiresAt")}>{formatDateTime(approval.expiresAt)}</MetaRow>
        )}
        {approval.decidedBy && (
          <MetaRow label={t("approvals.detail.decidedBy")}>
            {approval.deciderApiKeyId
              ? t("approvals.detail.decidedThroughKey", {
                  person: personLabel(approval.deciderName),
                  key: approval.deciderApiKeyName ?? approval.deciderApiKeyId,
                })
              : personLabel(approval.deciderName)}
          </MetaRow>
        )}
        {approval.decidedAt && (
          <MetaRow label={t("approvals.detail.decidedAt")}>{formatDateTime(approval.decidedAt)}</MetaRow>
        )}
        {approval.reason && <MetaRow label={t("approvals.detail.reason")}>{approval.reason}</MetaRow>}
      </dl>
    </section>
  );
}
