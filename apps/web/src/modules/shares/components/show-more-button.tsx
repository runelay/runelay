import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { keepInPlace } from "@/modules/shares/utils/keep-in-place";

interface ShowMoreButtonProps {
  expanded: boolean;
  controls: string;
  moreLabel: string;
  onChange: (expanded: boolean) => void;
  className?: string;
}

export function ShowMoreButton({ expanded, controls, moreLabel, onChange, className }: ShowMoreButtonProps) {
  const t = useT();

  return (
    <Button
      variant="ghost"
      aria-expanded={expanded}
      aria-controls={controls}
      onClick={({ currentTarget }) => {
        if (expanded) keepInPlace(currentTarget, () => onChange(false));
        else onChange(true);
      }}
      className={cn("h-11 w-full text-foreground sm:h-9", className)}
    >
      {expanded ? t("shares.content.showLess") : moreLabel}
      <HugeiconsIcon
        icon={ArrowDown01Icon}
        strokeWidth={1.8}
        className={cn("transition-transform duration-200", expanded && "rotate-180")}
      />
    </Button>
  );
}
