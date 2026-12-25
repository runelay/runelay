import type { SelectOption } from "@/components/ui/form/select";
import { Select } from "@/components/ui/form/select";
import { cn } from "@/lib/utils";
import { useRoleAppearance } from "@/modules/teams/hooks/use-role-appearance";
import { RoleTile } from "./role-tile";

interface RoleBadgeProps {
  role: string;
  label: string;
  select?: {
    label: string;
    options: SelectOption<string>[];
    onChange: (role: string) => void;
  };
  className?: string;
}

const BADGE = "h-7 max-w-full gap-2 text-[13px] font-medium";

export function RoleBadge({ role, label, select, className }: RoleBadgeProps) {
  const { icon, color } = useRoleAppearance(role);
  const tile = <RoleTile icon={icon} color={color} />;

  if (select)
    return (
      <Select
        variant="bare"
        align="start"
        label={select.label}
        value={role}
        onChange={select.onChange}
        options={select.options}
        placeholder={label}
        leading={tile}
        className={cn(
          BADGE,
          "-ml-1.5 max-w-[calc(100%+0.375rem)] rounded-md px-1.5 hover:bg-foreground/[0.06]",
          className,
        )}
      />
    );

  return (
    <span className={cn("inline-flex min-w-0 items-center", BADGE, className)}>
      {tile}
      <span className="truncate">{label}</span>
    </span>
  );
}
