import { Tick02Icon, UserMultipleIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { MemberView } from "@runelay/shared";
import { UserAvatar } from "@/components/layout/user-avatar";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface MemberOptionProps {
  id: string;
  member: MemberView | null;
  selected: boolean;
  active: boolean;
  disabled: boolean;
  onSelect: () => void;
  onHover: () => void;
}

export function MemberOption({ id, member, selected, active, disabled, onSelect, onHover }: MemberOptionProps) {
  const t = useT();

  return (
    <button
      id={id}
      type="button"
      role="option"
      tabIndex={-1}
      aria-selected={selected}
      aria-disabled={disabled || undefined}
      onPointerDown={(event) => event.preventDefault()}
      onPointerMove={onHover}
      onClick={onSelect}
      className={cn(
        "flex min-h-11 w-full shrink-0 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] font-medium outline-none transition-colors duration-150 aria-disabled:cursor-not-allowed",
        active && "bg-foreground/[0.06]",
      )}
    >
      {member ? (
        <UserAvatar name={member.name} seed={member.userId} image={member.image} />
      ) : (
        <span className="flex size-6 shrink-0 items-center justify-center text-muted-foreground">
          <HugeiconsIcon icon={UserMultipleIcon} size={16} strokeWidth={1.6} aria-hidden />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{member ? member.name : t("activity.filters.allMembers")}</span>
        {member && <span className="truncate text-[12px] font-normal text-muted-foreground">{member.email}</span>}
      </span>
      <HugeiconsIcon
        icon={Tick02Icon}
        size={15}
        strokeWidth={2}
        aria-hidden
        className={cn(
          "shrink-0 transition-[opacity,scale] duration-150",
          selected ? "scale-100 opacity-100" : "scale-75 opacity-0",
        )}
      />
    </button>
  );
}
