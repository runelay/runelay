import { useT } from "@/lib/i18n";
import { AgentChip } from "./agent-chip";

interface CallAgentProps {
  keyId: string | null;
  keyName: string | null;
  revoked?: boolean;
}

export function CallAgent({ keyId, keyName, revoked = false }: CallAgentProps) {
  const t = useT();

  if (keyId === null) return <AgentChip name={t("activity.filters.noAgent")} seed="none" muted />;
  if (revoked)
    return (
      <AgentChip name={keyName ?? t("activity.usage.removed.agent")} seed={keyId} muted revoked={keyName !== null} />
    );
  return <AgentChip name={keyName ?? t("apiKeys.unnamed")} seed={keyId} />;
}
