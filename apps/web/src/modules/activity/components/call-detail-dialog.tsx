import type { ActivityCallView } from "@runelay/shared";
import { formatDateTime, formatDuration, formatRelative } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { activityMemberHint } from "@/modules/activity/utils/activity-member";
import { callOutcomeOf, outcomeHintOf } from "@/modules/activity/utils/call-outcome";
import { shortKeyId } from "@/modules/activity/utils/key-label";
import { shareEvent } from "@/modules/activity/utils/share-event";
import { ActivityDetailDialog } from "./activity-detail-dialog";
import { CallAgent } from "./call-agent";
import { MemberChip } from "./member-chip";

interface CallDetailDialogProps {
  call: ActivityCallView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CallDetailDialog({ call, open, onOpenChange }: CallDetailDialogProps) {
  const t = useT();
  const { source, tool, ok, errorCode, keyId, keyName, keyRevoked, member, durationMs, createdAt } = call;
  const event = shareEvent(source, tool);
  const outcome = callOutcomeOf(call);
  const outcomeHint = outcomeHintOf(outcome, errorCode);
  const revokedHint = keyRevoked && t(keyName === null ? "activity.detail.removedHint" : "activity.detail.revokedHint");

  return (
    <ActivityDetailDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("activity.detail.call")}
      rows={[
        {
          label: t("activity.detail.tool"),
          value: event ? t(event.key, { name: event.name }) : <span className="font-mono text-[12.5px]">{tool}</span>,
        },
        { label: t("activity.detail.connector"), value: source },
        {
          label: t("activity.detail.status"),
          value: <span className={cn(!ok && "text-destructive")}>{t(`activity.detail.outcome.${outcome}`)}</span>,
          hint:
            [outcomeHint && t(outcomeHint), errorCode && t("activity.detail.code", { code: errorCode })]
              .filter(Boolean)
              .join(" ") || undefined,
        },
        {
          label: t("activity.detail.agent"),
          value: <CallAgent keyId={keyId} keyName={keyName} revoked={keyRevoked} />,
          hint:
            [keyId && t("activity.detail.keyId", { id: shortKeyId(keyId) }), revokedHint].filter(Boolean).join(". ") ||
            undefined,
        },
        {
          label: t("activity.detail.member"),
          value: <MemberChip member={member} detailed />,
          hint: activityMemberHint(member, t),
        },
        { label: t("activity.detail.duration"), value: formatDuration(durationMs) },
        {
          label: t("activity.detail.date"),
          value: <time dateTime={createdAt}>{formatDateTime(createdAt)}</time>,
          hint: formatRelative(createdAt),
        },
      ]}
    />
  );
}
