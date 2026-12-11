import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { POLICY_CONDITION_OPS, type PolicyConditionOp } from "@runelay/shared";
import { IconAction } from "@/components/ui/action/icon-action";
import { Input } from "@/components/ui/form/input";
import { Select } from "@/components/ui/form/select";
import { useT } from "@/lib/i18n";

export interface ConditionDraft {
  key: string;
  path: string;
  op: PolicyConditionOp;
  value: string;
}

interface ConditionRowProps {
  condition: ConditionDraft;
  onChange: (next: ConditionDraft) => void;
  onRemove: () => void;
}

export function ConditionRow({ condition, onChange, onRemove }: ConditionRowProps) {
  const t = useT();

  return (
    <div className="flex items-center gap-2">
      <Input
        value={condition.path}
        onChange={(event) => onChange({ ...condition, path: event.target.value })}
        placeholder={t("policies.form.pathPlaceholder")}
        aria-label={t("policies.form.path")}
        className="min-w-0 flex-1 font-mono"
        autoComplete="off"
        spellCheck={false}
      />
      <Select
        value={condition.op}
        onChange={(op) => onChange({ ...condition, op })}
        label={t("policies.form.op")}
        options={POLICY_CONDITION_OPS.map((op) => ({ value: op, label: t(`policies.ops.${op}`) }))}
        className="w-36 shrink-0"
      />
      {condition.op !== "exists" && (
        <Input
          value={condition.value}
          onChange={(event) => onChange({ ...condition, value: event.target.value })}
          placeholder={t("policies.form.valuePlaceholder")}
          aria-label={t("policies.form.value")}
          className="min-w-0 flex-1 font-mono"
          autoComplete="off"
          spellCheck={false}
        />
      )}
      <IconAction icon={Cancel01Icon} label={t("policies.form.removeCondition")} onClick={onRemove} />
    </div>
  );
}
