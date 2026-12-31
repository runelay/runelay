import type { KnowledgeConflict } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { ConflictRow } from "./conflict-row";
import { useKnowledgePages } from "./knowledge-pages";
import { RecordList } from "./records";

export function SimilarMemories({ slug }: { slug: string }) {
  const t = useT();
  const query = useKnowledgePages<KnowledgeConflict>("/knowledge/conflicts", { slug });
  if (!query.data?.pages[0]?.items.length || (query.isError && !query.isFetchNextPageError)) return null;
  return (
    <div className="grid gap-2 py-1">
      <h3 className="font-medium">{t("knowledge.similar")}</h3>
      <RecordList query={query} flush identify={(row) => row.item.id + row.other.id}>
        {(row) => <ConflictRow conflict={row} />}
      </RecordList>
    </div>
  );
}
