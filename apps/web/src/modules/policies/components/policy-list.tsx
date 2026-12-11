import type { PolicyView } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { usePolicyActions } from "@/modules/policies/hooks/use-policy-actions";
import { PolicyRow } from "./policy-row";

interface PolicyListProps {
  policies: PolicyView[];
  editable: boolean;
}

export function PolicyList({ policies, editable }: PolicyListProps) {
  const t = useT();
  const { toggle, move, remove } = usePolicyActions();

  if (policies.length === 0) {
    return (
      <div className="rounded-xl bg-card p-6 text-center text-sm text-muted-foreground">{t("policies.empty")}</div>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      <AnimatePresence initial={false}>
        {policies.map((policy, index) => (
          <m.li
            key={policy.id}
            layout
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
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
          </m.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
