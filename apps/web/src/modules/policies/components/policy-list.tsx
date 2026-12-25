import type { PolicyView } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { PanelPoliciesIcon } from "@/components/layout/panel-icons";
import { EmptyState } from "@/components/ui/display/empty-state";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { usePolicyActions } from "@/modules/policies/hooks/use-policy-actions";
import { SettingsGroup } from "@/modules/settings/components/settings-group";
import { PolicyRow } from "./policy-row";

interface PolicyListProps {
  policies: PolicyView[];
  editable: boolean;
}

export function PolicyList({ policies, editable }: PolicyListProps) {
  const t = useT();
  const { toggle, move, remove } = usePolicyActions();

  if (policies.length === 0)
    return <EmptyState icon={PanelPoliciesIcon} title={t("policies.emptyTitle")} description={t("policies.empty")} />;

  return (
    <SettingsGroup title={t("policies.order")} footer={!editable && t("policies.readOnly")}>
      <AnimatePresence initial={false}>
        {policies.map((policy, index) => (
          <m.div
            key={policy.id}
            layout="position"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ ...UI_SPRING, mass: 0.7 }}
            className="overflow-hidden"
          >
            <PolicyRow
              policy={policy}
              editable={editable}
              first={index === 0}
              last={index === policies.length - 1}
              onToggle={(enabled) => toggle(policy, enabled)}
              onMove={(offset) => move(policies, index, offset)}
              onDelete={() => remove(policy)}
            />
          </m.div>
        ))}
      </AnimatePresence>
    </SettingsGroup>
  );
}
