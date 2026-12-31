import type { KnowledgeItem, SkillSnapshot } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { read, useChange } from "./api";
import { segment } from "./model";
import { Notice } from "./notice";
import { VersionDiff } from "./version-diff";

interface VersionCompareProps {
  item: KnowledgeItem;
  revision: number;
  canRestore: boolean;
  onRestored: () => void;
}

export function VersionCompare({ item, revision, canRestore, onRestored }: VersionCompareProps) {
  const base = `/skills/${segment(item.slug)}`;
  const current = useQuery(read<SkillSnapshot>(`${base}/versions/${item.revision}`));
  const selected = useQuery(read<SkillSnapshot>(`${base}/versions/${revision}`));
  const restore = useChange(
    () => api.post<KnowledgeItem>(`${base}/restore`, { revision, expectedRevision: item.revision }),
    onRestored,
  );
  if (selected.isError || !selected.data) return <Notice query={selected} />;
  if (current.isError || !current.data) return <Notice query={current} />;
  return (
    <VersionDiff
      live={current.data}
      past={selected.data}
      restoring={restore.isPending}
      onRestore={canRestore ? () => restore.mutate() : undefined}
    />
  );
}
