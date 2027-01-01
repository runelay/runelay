import type { ApprovalView } from "@runelay/shared";
import { Link } from "@tanstack/react-router";
import { VisibleText } from "@/components/ui/display/visible-text";
import { formatDateTime, formatRelative } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { revealHidden } from "@/lib/visible-text";
import { argsPreview, personLabel } from "./approval-person";
import { ApprovalStatusBadge } from "./approval-status-badge";

export function ApprovalRow({ approval }: { approval: ApprovalView }) {
  const t = useT();
  const keyLabel = approval.apiKeyName
    ? t("approvals.viaNamedKey", { key: revealHidden(approval.apiKeyName) })
    : t("approvals.viaKey");

  return (
    <Link
      to="/approvals/$id"
      params={{ id: approval.id }}
      className="flex items-center gap-3 rounded-xl bg-muted/60 p-4 outline-none transition-[background-color,scale] duration-200 hover:bg-muted dark:bg-card dark:hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/30 active:scale-[0.99]"
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex min-w-0 items-baseline gap-2">
          <code className="truncate font-mono text-sm font-semibold">
            <VisibleText text={`${approval.source}.${approval.tool}`} />
          </code>
          <span className="min-w-0 truncate text-xs text-muted-foreground">
            <VisibleText
              text={
                approval.question
                  ? t("approvals.detail.service")
                  : (approval.policyName ?? t("approvals.detail.deletedPolicy"))
              }
            />
          </span>
        </div>
        <code className="truncate font-mono text-xs text-muted-foreground">{argsPreview(approval.args)}</code>
        <span className="truncate text-xs text-muted-foreground">
          {t("approvals.requestedAgo", {
            person: personLabel(approval.requesterName, approval.requesterEmail),
            age: formatRelative(approval.createdAt),
          })}
          {approval.apiKeyId && ` · ${keyLabel}`}
        </span>
        {approval.status === "pending" && approval.previousDeniedAt && (
          <span className="text-xs text-pretty text-warning">
            {t("approvals.previousDenial", { date: formatDateTime(approval.previousDeniedAt) })}
          </span>
        )}
      </div>
      <ApprovalStatusBadge status={approval.status} />
    </Link>
  );
}
