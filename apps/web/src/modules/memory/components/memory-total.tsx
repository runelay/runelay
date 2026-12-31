import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { TitleCount } from "@/components/ui/display/title-count";
import { useT } from "@/lib/i18n";
import { memoriesQuery, type MemoryListFilter } from "@/modules/memory/api/memories.api";

interface MemoryTotalProps {
  filter: MemoryListFilter;
}

export function MemoryTotal({ filter }: MemoryTotalProps) {
  const t = useT();
  const { data } = useInfiniteQuery({ ...memoriesQuery(filter), placeholderData: keepPreviousData });
  const total = data?.pages[0]?.total;
  return <TitleCount value={total} label={t.plural("memory.page.total", total ?? 0)} />;
}
