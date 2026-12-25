import { Tooltip } from "@/components/ui/overlay/tooltip";
import { useT } from "@/lib/i18n";
import { shortKeyId } from "@/modules/activity/utils/key-label";
import { AgentChip } from "./agent-chip";

interface RemovedKeyChipProps {
  keyId: string;
}

export function RemovedKeyChip({ keyId }: RemovedKeyChipProps) {
  const t = useT();

  return (
    <Tooltip content={t("activity.key.id", { id: shortKeyId(keyId) })} openOnTap>
      <button
        type="button"
        className="flex max-w-full rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
      >
        <AgentChip name={t("activity.usage.removed.agent")} seed={keyId} muted />
      </button>
    </Tooltip>
  );
}
