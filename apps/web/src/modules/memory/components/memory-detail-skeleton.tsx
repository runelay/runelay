import { useT } from "@/lib/i18n";
import { DetailSkeleton } from "@/modules/knowledge/detail-skeleton";

export function MemoryDetailSkeleton() {
  const t = useT();
  return <DetailSkeleton back={t("memory.detail.back")} tabs={[t("knowledge.body"), t("memory.versions.title")]} />;
}
