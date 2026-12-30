import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  MoreHorizontalIcon,
  PencilEdit02Icon,
  UserCheck01Icon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { type MemoryFolderColor, POLICY_WILDCARD, type PolicyAction, type PolicyView } from "@runelay/shared";
import { useRef, useState } from "react";
import { IconAction } from "@/components/ui/action/icon-action";
import { Switch } from "@/components/ui/form/switch";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { DropdownMenu } from "@/components/ui/overlay/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { SettingsRow } from "@/modules/settings/components/settings-row";
import { PolicyDialog } from "./policy-dialog";

const ACTION_TILE: Record<PolicyAction, { icon: IconSvgElement; color: MemoryFolderColor }> = {
  allow: { icon: CheckmarkCircle02Icon, color: "green" },
  deny: { icon: CancelCircleIcon, color: "red" },
  approve: { icon: UserCheck01Icon, color: "yellow" },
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
  const anchor = useRef<HTMLDivElement>(null);
  const afterMenu = useRef<(() => void) | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  const anySource = policy.source === POLICY_WILDCARD;
  const anyTool = policy.tool === POLICY_WILDCARD;
  const source = anySource ? t("policies.anySource") : policy.source;
  const tool = anyTool ? t("policies.anyTool") : policy.tool;
  const target = anySource || anyTool ? `${source} · ${tool}` : `${source}.${tool}`;
  const count = policy.conditions.length;

  const move = (event: Event, offset: -1 | 1) => {
    event.preventDefault();
    onMove(offset);
  };

  const openNext = (event: Event) => {
    if (!afterMenu.current) return;
    event.preventDefault();
    afterMenu.current();
    afterMenu.current = null;
  };

  return (
    <div ref={anchor} className={cn("transition-opacity duration-200", !policy.enabled && "opacity-60")}>
      <SettingsRow
        {...ACTION_TILE[policy.action]}
        title={policy.name}
        detail={[
          t(`policies.actions.${policy.action}`),
          target,
          policy.memberIds === null
            ? t("policies.restrictedMembers")
            : policy.memberIds.length > 0 && t.plural("policies.memberCount", policy.memberIds.length),
          count > 0 && t.plural("policies.conditionCount", count),
          !policy.enabled && t("policies.disabled"),
        ]
          .filter(Boolean)
          .join(" · ")}
      >
        {editable && (
          <DropdownMenu
            open={menuOpen}
            onOpenChange={setMenuOpen}
            onCloseAutoFocus={openNext}
            className="w-44"
            trigger={
              <IconAction
                icon={MoreHorizontalIcon}
                label={t("policies.options", { name: policy.name })}
                className="size-11 sm:size-8"
              />
            }
          >
            <DropdownMenuItem
              icon={PencilEdit02Icon}
              onSelect={() => {
                afterMenu.current = () => setEditing(true);
              }}
            >
              {t("policies.edit")}
            </DropdownMenuItem>
            <DropdownMenuItem icon={ArrowUp01Icon} disabled={first} onSelect={(event) => move(event, -1)}>
              {t("policies.moveUp")}
            </DropdownMenuItem>
            <DropdownMenuItem icon={ArrowDown01Icon} disabled={last} onSelect={(event) => move(event, 1)}>
              {t("policies.moveDown")}
            </DropdownMenuItem>
            <DropdownMenuItem
              icon={Delete02Icon}
              destructive
              onSelect={() => {
                afterMenu.current = () => setConfirming(true);
              }}
            >
              {t("policies.delete")}
            </DropdownMenuItem>
          </DropdownMenu>
        )}
        <Switch
          checked={policy.enabled}
          onCheckedChange={onToggle}
          disabled={!editable}
          label={t("policies.toggle", { name: policy.name })}
        />
      </SettingsRow>
      {editable && (
        <>
          <ConfirmPopover
            open={confirming}
            onOpenChange={setConfirming}
            anchorRef={anchor}
            title={t("policies.deleteTitle", { name: policy.name })}
            description={t("policies.deleteDescription")}
            confirmLabel={t("policies.delete")}
            onConfirm={onDelete}
          />
          <PolicyDialog open={editing} onOpenChange={setEditing} policy={policy} />
        </>
      )}
    </div>
  );
}
