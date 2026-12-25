import { cn } from "@/lib/utils";
import type { OpenedItem } from "@/modules/shares/utils/shared-item";
import { HiddenNotice } from "./hidden-notice";
import { SharedMemoryCard } from "./shared-memory-card";
import { SharedSecretCard } from "./shared-secret-card";
import { SharedSkillCards } from "./shared-skill-cards";

interface SharedItemViewProps {
  opened: OpenedItem;
  surface: string;
  className?: string;
}

export function SharedItemView({ opened: { item, hidden }, surface, className }: SharedItemViewProps) {
  return (
    <div className={cn("flex w-full flex-col gap-3", className)}>
      <HiddenNotice kind={item.kind} findings={hidden} />
      {item.kind === "secret" && <SharedSecretCard payload={item.payload} className={surface} />}
      {item.kind === "memory" && <SharedMemoryCard payload={item.payload} className={surface} />}
      {item.kind === "skill" && <SharedSkillCards payload={item.payload} hidden={hidden} className={surface} />}
    </div>
  );
}
