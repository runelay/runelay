import { ArrowDown01Icon, ArrowUp01Icon, Delete02Icon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { POLICY_WILDCARD, type PolicyAction, type PolicyView } from "@runelay/shared";
import { useState } from "react";
import { IconAction } from "@/components/ui/action/icon-action";
import { Switch } from "@/components/ui/form/switch";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { PolicyDialog } from "./policy-dialog";

const ACTION_TONES: Record<PolicyAction, string> = {
  allow: "bg-success/10 text-success",
  deny: "bg-destructive/10 text-destructive",
  approve: "bg-warning/10 text-warning",
};

interface PolicyRowProps {
  policy: PolicyView;
  editable: boolean;
  first: boolean;
  last: boolean;
  onToggle: (enabled: boolean) => void;
  onMove: (offset: -1 | 1) => void;
  onDelete: () => void;
}

export function PolicyRow({ policy, editable, first, last, onToggle, onMove, onDelete }: PolicyRowProps) {
  const t = useT();
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  const anySource = policy.source === POLICY_WILDCARD;
  const anyTool = policy.tool === POLICY_WILDCARD;
  const source = anySource ? t("policies.anySource") : policy.source;
  const tool = anyTool ? t("policies.anyTool") : policy.tool;
  const target = anySource || anyTool ? `${source} · ${tool}` : `${source}.${tool}`;
  const count = policy.conditions.length;

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl bg-card p-4 shadow-xs transition-opacity duration-200",
        !policy.enabled && "opacity-60",
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-semibold">{policy.name}</span>
          <span
            className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", ACTION_TONES[policy.action])}
          >
            {t(`policies.actions.${policy.action}`)}
          </span>
        </div>
        <span className="truncate text-xs text-muted-foreground">
          <code className="font-mono">{target}</code>
          {count > 0 && ` · ${t.plural("policies.conditionCount", count)}`}
          {!policy.enabled && ` · ${t("policies.disabled")}`}
        </span>
      </div>
      {editable && (
        <>
          <IconAction icon={ArrowUp01Icon} label={t("policies.moveUp")} disabled={first} onClick={() => onMove(-1)} />
          <IconAction icon={ArrowDown01Icon} label={t("policies.moveDown")} disabled={last} onClick={() => onMove(1)} />
          <IconAction icon={PencilEdit02Icon} label={t("policies.edit")} onClick={() => setEditing(true)} />
          <ConfirmPopover
            open={confirming}
            onOpenChange={setConfirming}
            trigger={<IconAction icon={Delete02Icon} label={t("policies.delete")} tone="destructive" />}
            title={t("policies.deleteTitle", { name: policy.name })}
            description={t("policies.deleteDescription")}
            confirmLabel={t("policies.delete")}
            onConfirm={onDelete}
          />
        </>
      )}
      <Switch
        checked={policy.enabled}
        onCheckedChange={onToggle}
        disabled={!editable}
        label={t("policies.toggle", { name: policy.name })}
      />
      {editable && <PolicyDialog open={editing} onOpenChange={setEditing} policy={policy} />}
    </div>
  );
}
