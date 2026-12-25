import { FilterHorizontalIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { SECRET_TYPES, type SecretType } from "@runelay/shared";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { DropdownMenu } from "@/components/ui/overlay/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { useT } from "@/lib/i18n";
import { SecretTypeTile } from "./secret-type-tile";

interface SecretTypeFilterProps {
  value?: SecretType;
  onChange: (type?: SecretType) => void;
  className?: string;
}

export function SecretTypeFilter({ value, onChange, className }: SecretTypeFilterProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const filter = t("secrets.list.filter");
  const label = value ? `${filter}: ${t(`secrets.types.${value}`)}` : filter;

  return (
    <DropdownMenu
      open={open}
      onOpenChange={setOpen}
      className="w-56"
      trigger={
        <Button variant="ghost" size="icon-sm" aria-label={label} title={label} className={className}>
          {value ? (
            <SecretTypeTile type={value} size="sm" />
          ) : (
            <HugeiconsIcon icon={FilterHorizontalIcon} size={15} strokeWidth={1.6} />
          )}
        </Button>
      }
    >
      <DropdownMenuItem checked={!value} onSelect={() => onChange(undefined)}>
        {t("secrets.list.allTypes")}
      </DropdownMenuItem>
      {SECRET_TYPES.map((type) => (
        <DropdownMenuItem key={type} checked={value === type} onSelect={() => onChange(type)}>
          <span className="flex items-center gap-2.5">
            <SecretTypeTile type={type} size="sm" />
            {t(`secrets.types.${type}`)}
          </span>
        </DropdownMenuItem>
      ))}
    </DropdownMenu>
  );
}
