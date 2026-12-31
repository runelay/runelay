import type { KnowledgeEvent } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { AgentChip } from "@/modules/activity/components/agent-chip";
import { MemberChip } from "@/modules/activity/components/member-chip";
import { authorOf } from "./event-line";

export function EventAuthor({ row }: { row: KnowledgeEvent }) {
  const t = useT();
  const { actorId, actorName, actorImage, byAgent } = row;
  const name = authorOf(row, t);
  if (byAgent) return <AgentChip name={name} seed={actorId ?? name} />;
  if (actorId && actorName)
    return <MemberChip member={{ kind: "member", userId: actorId, name: actorName, email: "", image: actorImage }} />;
  return (
    <span title={name} className="block truncate text-[13px] text-foreground">
      {name}
    </span>
  );
}
