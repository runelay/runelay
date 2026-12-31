import type { KnowledgeEvent } from "@runelay/shared";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import type { MemoryUsageFilter } from "@/modules/activity/api/activity-usage.api";
import { CLEARED_MEMORY_FILTERS } from "@/modules/activity/constants/usage.constants";
import { useKnowledgePages } from "./knowledge-pages";
import { MemoryUsageChips } from "./memory-usage-chips";
import { MemoryUsageTable } from "./memory-usage-table";

interface MemoryUsageProps {
  filter: MemoryUsageFilter;
  onChange: (next: Partial<MemoryUsageFilter>) => void;
}

export function MemoryUsage({ filter, onChange }: MemoryUsageProps) {
  const query = useKnowledgePages<KnowledgeEvent>("/knowledge/timeline", {
    scope: "memories",
    q: filter.query,
    days: filter.days,
    event: filter.event,
    folderId: filter.folder,
    slug: filter.memory,
    memberIds: filter.memberId,
  });
  const { query: words, memberId, event, folder, memory, days } = filter;
  const filtered = Boolean(words || memberId || event || folder || memory) || days < 30;
  const clear = () => onChange({ query: undefined, memberId: undefined, days: undefined, ...CLEARED_MEMORY_FILTERS });
  return (
    <div className={cn(SENSITIVE_CLASS, "flex flex-col gap-2")}>
      <MemoryUsageChips filter={filter} memoryName={query.data?.pages[0]?.items[0]?.name} onChange={onChange} />
      <MemoryUsageTable query={query} filtered={filtered} onClear={clear} />
    </div>
  );
}
