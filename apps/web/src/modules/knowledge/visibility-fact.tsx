import { ArrowDown01Icon, SquareLock02Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { Visibility } from "@runelay/shared";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { DropdownMenu } from "@/components/ui/overlay/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { useT } from "@/lib/i18n";
import { type PrivatizeArea, useCanPrivatize } from "@/modules/teams/hooks/use-can-privatize";
import { DetailFact, FACT_ACTION } from "./detail-fact";

const ICONS = { shared: UserGroupIcon, private: SquareLock02Icon };

interface VisibilityFactProps {
  area: Extract<PrivatizeArea, "memories" | "skills">;
  name: string;
  value: Visibility;
  shareCopy?: { title: string; description: string };
  onChange: (value: Visibility) => void;
}

export function VisibilityFact({ area, name, value, shareCopy, onChange }: VisibilityFactProps) {
  const t = useT();
  const trigger = useRef<HTMLButtonElement>(null);
  const confirmNext = useRef(false);
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const canPrivatize = useCanPrivatize(area);
  const locked = value === "shared" && !canPrivatize;
  const icon = <HugeiconsIcon icon={ICONS[value]} size={16} strokeWidth={1.6} aria-hidden className="mx-0.5" />;
  const shown = <span className="min-w-0 truncate">{t(`teams.visibility.${value}`)}</span>;
  const share = area === "memories" ? "memory.share" : "skills.share";
  const choose = (next: Visibility) => {
    if (next === value) return;
    if (next === "shared" && !canPrivatize) confirmNext.current = true;
    else onChange(next);
  };

  return (
    <DetailFact
      label={t("teams.visibility.label")}
      hint={t(locked ? "teams.visibility.lockedHint" : "teams.visibility.description")}
    >
      {locked ? (
        <span className="flex min-w-0 items-center gap-1.5">
          {icon}
          {shown}
        </span>
      ) : (
        <DropdownMenu
          open={open}
          onOpenChange={setOpen}
          onCloseAutoFocus={(event) => {
            if (!confirmNext.current) return;
            confirmNext.current = false;
            event.preventDefault();
            setConfirming(true);
          }}
          align="start"
          className="w-44"
          trigger={
            <Button ref={trigger} type="button" variant="ghost" size="sm" className={FACT_ACTION}>
              {icon}
              {shown}
              <HugeiconsIcon icon={ArrowDown01Icon} size={14} strokeWidth={1.6} aria-hidden />
            </Button>
          }
        >
          {(["shared", "private"] as const).map((option) => (
            <DropdownMenuItem
              key={option}
              icon={ICONS[option]}
              checked={option === value}
              onSelect={() => choose(option)}
            >
              {t(`teams.visibility.${option}`)}
            </DropdownMenuItem>
          ))}
        </DropdownMenu>
      )}
      <ConfirmPopover
        open={confirming}
        onOpenChange={setConfirming}
        anchorRef={trigger}
        title={shareCopy?.title ?? t(`${share}.title`, { name })}
        description={shareCopy?.description ?? t(`${share}.description`)}
        confirmLabel={t(`${share}.confirm`)}
        onConfirm={() => onChange("shared")}
      />
    </DetailFact>
  );
}
