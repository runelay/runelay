import { UserLock01Icon, UserMultipleIcon, UserQuestion01Icon, UserRemove01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ActivityMemberView } from "@runelay/shared";
import { UserAvatar } from "@/components/layout/user-avatar";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { activityMemberHint, activityMemberLabel } from "@/modules/activity/utils/activity-member";

const GLYPH = { removed: UserRemove01Icon, multiple: UserMultipleIcon, restricted: UserLock01Icon };

interface MemberChipProps {
  member: ActivityMemberView | null | undefined;
  detailed?: boolean;
}

export function MemberChip({ member, detailed = false }: MemberChipProps) {
  const t = useT();
  const label = activityMemberLabel(member, t);

  if (member?.kind === "member")
    return (
      <span className="flex min-w-0 max-w-full items-center gap-2" title={member.email || undefined}>
        <UserAvatar
          name={member.name}
          seed={member.userId}
          image={member.image}
          className={cn(!detailed && "size-5")}
        />
        <span className="flex min-w-0 flex-col">
          <span className={cn("truncate", detailed && "text-[13px] font-medium text-foreground")}>{label}</span>
          {detailed && member.email && <span className="truncate text-[12px]">{member.email}</span>}
        </span>
      </span>
    );

  return (
    <span className="flex min-w-0 max-w-full items-center gap-2" title={activityMemberHint(member, t) ?? label}>
      <span className={cn("flex shrink-0 items-center justify-center", detailed ? "size-6" : "size-5")}>
        <HugeiconsIcon
          icon={member ? GLYPH[member.kind] : UserQuestion01Icon}
          size={15}
          strokeWidth={1.6}
          aria-hidden
        />
      </span>
      <span className={cn("truncate", detailed && "text-[13px]")}>{label}</span>
    </span>
  );
}
