import { UserAdd01Icon, UserRemove01Icon } from "@hugeicons/core-free-icons";
import type { KnowledgeItem, SkillResponsibility } from "@runelay/shared";
import { IconAction } from "@/components/ui/action/icon-action";
import { api } from "@/lib/api-client";
import { formatNumber } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useChange } from "./api";
import { DetailFact } from "./detail-fact";
import { segment } from "./model";

export function MaintenanceFact({ item, value }: { item: KnowledgeItem; value: SkillResponsibility }) {
  const t = useT();
  const change = useChange((action: "take" | "leave") =>
    api.post<SkillResponsibility>(`/skills/${segment(item.slug)}/responsibility`, {
      action,
      itemId: item.id,
      expectedRevision: item.revision,
    }),
  );
  const mine = change.isPending ? change.variables === "take" : value.declaredByMe;
  const people = Math.max(0, value.people + Number(mine) - Number(value.declaredByMe));

  return (
    <DetailFact label={t("knowledge.maintenance")} hint={t("knowledge.responsibility")}>
      <span aria-live="polite" className="min-w-0 flex-1 truncate">
        {people === 0 ? t("knowledge.nobody") : formatNumber(people)}
        {mine && ` · ${t("knowledge.includesYou")}`}
      </span>
      {value.canDeclare && (
        <IconAction
          type="button"
          icon={mine ? UserRemove01Icon : UserAdd01Icon}
          label={t(mine ? "knowledge.leaveSkill" : "knowledge.takeSkill")}
          className="max-sm:size-11"
          disabled={change.isPending}
          onClick={() => change.mutate(value.declaredByMe ? "leave" : "take")}
        />
      )}
    </DetailFact>
  );
}
