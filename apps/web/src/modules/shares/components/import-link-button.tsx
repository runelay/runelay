import { Link04Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { canShare } from "@runelay/shared/share-crypto";
import { DIALOG_HEADER_BUTTON } from "@/components/ui/overlay/dialog";
import { Tooltip } from "@/components/ui/overlay/tooltip";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function ImportLinkButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  const t = useT();
  if (!canShare()) return null;

  const label = t("shares.import.action");
  return (
    <Tooltip content={label} hideArrow>
      <button
        type="button"
        className={cn(DIALOG_HEADER_BUTTON, "disabled:opacity-50")}
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
      >
        <HugeiconsIcon icon={Link04Icon} className="size-4" strokeWidth={1.6} aria-hidden />
      </button>
    </Tooltip>
  );
}
