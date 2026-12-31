import type { MemoryView } from "@runelay/shared";
import { Skeleton } from "@/components/ui/display/skeleton";
import { useT } from "@/lib/i18n";
import { DateFact } from "@/modules/knowledge/date-fact";
import { DetailFact } from "@/modules/knowledge/detail-fact";
import { MemoryStatus } from "@/modules/knowledge/memory-status";
import { Notice } from "@/modules/knowledge/notice";
import type { Detail } from "@/modules/knowledge/use-detail";
import { MEMORY_TYPE_LABEL } from "@/modules/memory/constants/memory.constants";
import { useCan } from "@/modules/teams/hooks/use-can";
import { MemoryFolderRow } from "./memory-folder-row";
import { MemoryLinks } from "./memory-links";
import { MemoryPinSwitch } from "./memory-pin-switch";
import { MemoryVisibilityRow } from "./memory-visibility-row";

interface MemoryFactsProps {
  memory: MemoryView;
  detail: Detail;
}

export function MemoryFacts({ memory, detail: { query, canWrite, reviewed } }: MemoryFactsProps) {
  const t = useT();
  const canPin = useCan("memories.pin");
  const item = query.isError ? undefined : query.data?.item;

  return (
    <div className="contents">
      <dl className="grid min-w-0">
        {item && <MemoryStatus item={item} memory={memory} canDecide={canWrite && !item.pinned} reviewed={reviewed} />}
        {query.isPending && <Skeleton className="my-1 h-6 w-full rounded-md" />}
        <DetailFact label={t("memory.fields.type")}>{t(MEMORY_TYPE_LABEL[memory.type])}</DetailFact>
        <MemoryFolderRow memory={memory} editable={canWrite} />
        <MemoryVisibilityRow memory={memory} />
        {(canPin || memory.pinned) && <MemoryPinSwitch memory={memory} editable={canPin} />}
        <DateFact label={t("memory.row.updatedAt")} at={memory.updatedAt} />
        {memory.receivedFrom && (
          <DetailFact label={t("knowledge.originLabel")}>
            <span className="truncate" title={memory.receivedFrom}>
              {memory.receivedFrom}
            </span>
          </DetailFact>
        )}
      </dl>
      {query.isError && <Notice query={query} />}
      <MemoryLinks memory={memory} />
    </div>
  );
}
