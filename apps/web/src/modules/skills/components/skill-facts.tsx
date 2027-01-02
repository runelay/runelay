import type { SkillView } from "@runelay/shared";
import { Skeleton } from "@/components/ui/display/skeleton";
import { useT } from "@/lib/i18n";
import { DateFact } from "@/modules/knowledge/date-fact";
import { DetailFact } from "@/modules/knowledge/detail-fact";
import { MaintenanceFact } from "@/modules/knowledge/maintenance-fact";
import { Notice } from "@/modules/knowledge/notice";
import { RequiredConnections } from "@/modules/knowledge/required-connections";
import type { Detail } from "@/modules/knowledge/use-detail";
import { SkillFolderRow } from "./skill-folder-row";
import { SkillVisibilityRow } from "./skill-visibility-row";

interface SkillFactsProps {
  skill: SkillView;
  detail: Detail;
}

export function SkillFacts({ skill, detail: { query, canWrite } }: SkillFactsProps) {
  const t = useT();
  const data = query.isError ? undefined : query.data;

  return (
    <div className="contents">
      <dl className="grid min-w-0">
        <SkillFolderRow skill={skill} editable={canWrite} />
        <SkillVisibilityRow skill={skill} />
        {data?.responsibility && <MaintenanceFact item={data.item} value={data.responsibility} />}
        <DateFact label={t("memory.row.updatedAt")} at={skill.updatedAt} />
        {skill.receivedFrom && (
          <DetailFact label={t("knowledge.originLabel")}>
            <span className="truncate" title={skill.receivedFrom}>
              {skill.receivedFrom}
            </span>
          </DetailFact>
        )}
      </dl>
      {data && data.requirements.length > 0 && <RequiredConnections requirements={data.requirements} />}
      {query.isPending && <Skeleton className="h-8 w-full rounded-lg" />}
      {query.isError && <Notice query={query} />}
    </div>
  );
}
