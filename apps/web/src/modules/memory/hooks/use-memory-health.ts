import type { KnowledgeConflict, Page } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { read } from "@/modules/knowledge/api";
import { memoryHealthQuery } from "@/modules/memory/api/memories.api";
import { HEALTH_DAYS } from "@/modules/memory/constants/memory.constants";

const conflictCount = read<Page<KnowledgeConflict>>("/knowledge/conflicts?limit=1");

export function useMemoryHealth() {
  const health = useQuery(memoryHealthQuery(HEALTH_DAYS));
  const conflicts = useQuery(conflictCount);
  const total = conflicts.data?.total;
  const showConflicts = total !== 0;
  const issues = health.data && health.data.stale.length + health.data.brokenLinks.length + health.data.isolated.length;

  return {
    health,
    total,
    showConflicts,
    pending: health.isPending || conflicts.isPending,
    clear: issues === 0 && !showConflicts,
  };
}
