import { Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { organizationCode, type OrganizationView } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { organizationReference } from "@/modules/organizations/utils/organization-reference";
import { OrganizationTile } from "./organization-tile";

interface OrganizationOptionProps {
  organization: OrganizationView;
  active: boolean;
  onSelect: (organization: OrganizationView) => void;
}

export function OrganizationOption({ organization, active, onSelect }: OrganizationOptionProps) {
  const t = useT();

  return (
    <button
      type="button"
      onClick={() => onSelect(organization)}
      aria-current={active || undefined}
      className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 py-1 text-left text-[13px] font-medium transition-colors duration-150 hover:bg-foreground/[0.06] sm:min-h-9"
    >
      <OrganizationTile name={organization.name} seed={organizationCode(organization.id)} logo={organization.logo} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate leading-[17px]">{organization.name}</span>
        <span className="truncate text-[11px] leading-[14px] font-normal text-muted-foreground tabular-nums">
          {organizationReference(organization, t)}
        </span>
      </span>
      <HugeiconsIcon
        icon={Tick02Icon}
        size={15}
        strokeWidth={2}
        className={cn(
          "shrink-0 transition-[opacity,scale] duration-150",
          active ? "opacity-100" : "scale-75 opacity-0",
        )}
      />
    </button>
  );
}
