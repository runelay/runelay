import { Key01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { SecretRequestView } from "@runelay/shared";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useT } from "@/lib/i18n";
import { meQuery } from "@/modules/auth/api/session.api";

export function SecretRequestItem({ request }: { request: SecretRequestView }) {
  const t = useT();
  const { data: me } = useSuspenseQuery(meQuery);
  const { approval, status } = request;
  const granting = status === "pending" || status === "approved";
  const scope = granting && approval !== "never" ? t(`secrets.request.scope.${approval}`) : null;
  const organization = me.organizations.length > 1 ? request.organizationName : null;
  const detail = [scope, organization].filter(Boolean).join(" · ");

  return (
    <div className="flex items-center gap-3 rounded-xl bg-foreground/5 p-3 dark:bg-background/50">
      <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-foreground/5">
        <HugeiconsIcon icon={Key01Icon} size={20} strokeWidth={1.6} />
      </span>
      <div className="flex min-w-0 flex-col">
        <bdi className="font-mono text-sm font-semibold wrap-anywhere">{request.secretName}</bdi>
        {detail && <span className="text-xs wrap-anywhere text-foreground/65">{detail}</span>}
      </div>
    </div>
  );
}
