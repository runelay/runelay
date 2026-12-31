import type { KnowledgeRef, Visibility } from "@runelay/shared";
import { useCan } from "@/modules/teams/hooks/use-can";
import { useCapabilities, useItem } from "./api";

export function useDetail(
  kind: KnowledgeRef["kind"],
  source: { slug: string; visibility: Visibility },
  locked = false,
) {
  const caps = useCapabilities();
  const canWrite = useCan(kind === "memory" ? "memories.write" : "skills.write") && !locked;
  const query = useItem(kind, source.slug);
  const item = query.data?.item;
  const reviewed = !!caps?.requireReview && source.visibility === "shared";
  return {
    caps,
    query,
    item,
    reviewed,
    canWrite,
    canEdit: canWrite && !reviewed,
    canPropose: canWrite && reviewed && !!item && !item.pinned,
  };
}

export type Detail = ReturnType<typeof useDetail>;
