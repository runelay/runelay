import type { SecretRequestView } from "@runelay/shared";
import { linkOptions } from "@tanstack/react-router";
import { VisibleText } from "@/components/ui/display/visible-text";
import { formatRelative } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { revealHidden } from "@/lib/visible-text";
import { SecretRequestSentence } from "./secret-request-sentence";
import { SecretRow } from "./secret-row";
import { SecretTypeTile } from "./secret-type-tile";

interface SecretRequestRowProps {
  request: SecretRequestView;
  active: boolean;
  opened: boolean;
}

export function SecretRequestRow({ request, active, opened }: SecretRequestRowProps) {
  const t = useT();
  const agent = request.apiKeyName ?? t("secrets.request.unnamedAgent");

  return (
    <SecretRow
      link={linkOptions({ to: "/secrets/requests/$id", params: { id: request.id }, replace: opened })}
      icon={<SecretTypeTile type="key" />}
      title={<VisibleText text={request.secretName} />}
      detail={`${revealHidden(agent)} · ${formatRelative(request.createdAt)}`}
      note={
        request.purpose === "share"
          ? t("secrets.request.shareLink")
          : request.destination && (
              <SecretRequestSentence text={t("secrets.request.sendTo")} names={{ host: request.destination }} />
            )
      }
      active={active}
    />
  );
}
