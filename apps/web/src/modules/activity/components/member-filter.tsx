import { ArrowDown01Icon, UserMultipleIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { UserAvatar } from "@/components/layout/user-avatar";
import { Button } from "@/components/ui/action/button";
import { Popover } from "@/components/ui/overlay/popover";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { FILTER_SURFACE } from "@/modules/activity/constants/filter-surface.constants";
import { teamMembersOf } from "@/modules/activity/utils/activity-member";
import { teamQuery } from "@/modules/teams/api/teams.api";
import { MemberPicker } from "./member-picker";

interface MemberFilterProps {
  value?: string;
  onChange: (memberId?: string) => void;
}

export function MemberFilter({ value, onChange }: MemberFilterProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { data: team } = useQuery({ ...teamQuery({ query: "", status: "member" }), enabled: value !== undefined });
  const selected = teamMembersOf(team).find(({ userId }) => userId === value);

  const labelOf = () => {
    if (value === undefined) return t("activity.filters.allMembers");
    if (selected) return selected.name;
    return t(team ? "activity.usage.removed.member" : "activity.filters.member");
  };
  const label = labelOf();

  const select = (memberId?: string) => {
    setOpen(false);
    if (memberId !== value) onChange(memberId);
  };

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      className="w-72"
      trigger={
        <Button
          variant="ghost"
          size="sm"
          title={selected?.email}
          aria-label={`${t("activity.filters.member")}: ${[label, selected?.email].filter(Boolean).join(", ")}`}
          className={cn("h-11 max-w-56 text-foreground sm:h-9", FILTER_SURFACE)}
        >
          {selected ? (
            <UserAvatar name={selected.name} seed={selected.userId} image={selected.image} className="size-5" />
          ) : (
            <HugeiconsIcon icon={UserMultipleIcon} strokeWidth={1.6} className="text-muted-foreground" />
          )}
          <span className="truncate">{label}</span>
          <HugeiconsIcon icon={ArrowDown01Icon} size={14} strokeWidth={1.8} className="size-3.5 opacity-60" />
        </Button>
      }
    >
      <MemberPicker value={value} onSelect={select} />
    </Popover>
  );
}
