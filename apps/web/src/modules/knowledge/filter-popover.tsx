import { FilterHorizontalIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Popover } from "@/components/ui/overlay/popover";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";

interface FilterPopoverProps {
  active: boolean;
  onClear: () => void;
  className?: string;
  children: ReactNode;
}

export function FilterPopover({ active, onClear, className, children }: FilterPopoverProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      fitViewport
      className={cn(SENSITIVE_CLASS, "w-64", className)}
      trigger={
        <Button
          type="button"
          size="icon"
          variant={active ? "glass" : "ghost"}
          className="relative size-11 sm:size-9"
          aria-label={t(active ? "activity.filters.applied" : "activity.filters.title")}
        >
          <HugeiconsIcon icon={FilterHorizontalIcon} strokeWidth={1.6} aria-hidden />
          {active && <span aria-hidden className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary" />}
        </Button>
      }
    >
      {children}
      <Button
        type="button"
        size="sm"
        variant="glass"
        disabled={!active}
        className="mt-1 min-h-11 w-full sm:min-h-8"
        onClick={onClear}
      >
        {t("activity.filters.clear")}
      </Button>
    </Popover>
  );
}
