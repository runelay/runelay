import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { Button } from "@/components/ui/action/button";
import { Tooltip } from "@/components/ui/overlay/tooltip";
import { cn } from "@/lib/utils";
import { RAIL_TARGET } from "./rail-target";

interface RailButtonProps {
  icon: IconSvgElement;
  label: string;
  onClick: () => void;
}

export function RailButton({ icon, label, onClick }: RailButtonProps) {
  return (
    <Tooltip content={label} side="right" hideArrow>
      <Button
        variant="ghost"
        size="icon"
        aria-label={label}
        onClick={onClick}
        className={cn(RAIL_TARGET, "not-disabled:hover:text-foreground/80")}
      >
        <HugeiconsIcon icon={icon} size={20} className="size-5" />
      </Button>
    </Tooltip>
  );
}
