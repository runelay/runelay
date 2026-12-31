import type { KnowledgeDetail, SkillRevision } from "@runelay/shared";
import { KnowledgePageEnd, useKnowledgePages } from "./knowledge-pages";
import { LibraryRowsSkeleton } from "./library-rows";
import { segment } from "./model";
import { Notice } from "./notice";
import { VersionCompare } from "./version-compare";
import { VersionList } from "./version-list";

interface SkillVersionsProps {
  detail: KnowledgeDetail;
  updatedAt: string;
  canRestore: boolean;
}

export function SkillVersions({ detail, updatedAt, canRestore }: SkillVersionsProps) {
  const { item, editorName, editedByAgent } = detail;
  const query = useKnowledgePages<SkillRevision>(`/skills/${segment(item.slug)}/versions`, {});
  if (query.isPending) return <LibraryRowsSkeleton compact />;
  if (!query.data || (query.isError && !query.isFetchNextPageError)) return <Notice query={query} />;
  const past = query.data.pages.flatMap(({ items }) => items).filter(({ revision }) => revision !== item.revision);
  return (
    <VersionList
      current={{ id: item.revision, at: updatedAt, editorName, editedByAgent }}
      past={past.map((version) => ({ ...version, id: version.revision, at: version.updatedAt }))}
      compare={(revision, close) => (
        <VersionCompare
          key={item.revision}
          item={item}
          revision={revision}
          canRestore={canRestore}
          onRestored={close}
        />
      )}
      end={<KnowledgePageEnd key={query.data.pages.length} query={query} />}
    />
  );
}
