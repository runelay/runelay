import { useT } from "@/lib/i18n";
import { DetailSkeleton } from "@/modules/knowledge/detail-skeleton";

export function SkillDetailSkeleton() {
  const t = useT();
  return (
    <DetailSkeleton
      toggle
      back={t("skills.detail.back")}
      tabs={[t("knowledge.body"), t("memory.versions.title"), t("knowledge.testTab")]}
    />
  );
}
