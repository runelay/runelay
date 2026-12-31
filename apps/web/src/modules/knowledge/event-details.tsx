import type { KnowledgeEvent } from "@runelay/shared";
import { formatDateTime } from "@/lib/format";
import { useT } from "@/lib/i18n";

const ORIGINS = { human: "human", agent: "agentOrigin", server: "system" } as const;

interface EventDetailsProps {
  row: KnowledgeEvent;
}

export function EventDetails({ row }: EventDetailsProps) {
  const t = useT();
  const origin = ORIGINS[row.origin];
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1.5 px-3 pt-1 pb-3 pl-10 text-xs [overflow-wrap:anywhere] [&_dt]:text-muted-foreground">
      <dt>{t("knowledge.dateLabel")}</dt>
      <dd>
        <time dateTime={row.at}>{formatDateTime(row.at)}</time>
      </dd>
      <dt>{t("knowledge.originLabel")}</dt>
      <dd>{t(`knowledge.${origin}`)}</dd>
      {row.revision !== null && (
        <>
          <dt>{t("knowledge.versionLabel")}</dt>
          <dd>{row.revision}</dd>
        </>
      )}
    </dl>
  );
}
