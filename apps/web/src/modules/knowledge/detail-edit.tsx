import { Edit02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import type { Detail } from "./use-detail";

interface DetailEditProps {
  detail: Detail;
  open: boolean;
  onOpen: (open: boolean) => void;
}

export function DetailEdit({ detail, open, onOpen }: DetailEditProps) {
  const t = useT();
  if (detail.canEdit ? open : !detail.canPropose) return null;
  const label = t(detail.canEdit ? "knowledge.edit" : open ? "knowledge.close" : "knowledge.propose");
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={label}
      aria-expanded={detail.canEdit ? undefined : open}
      className="text-foreground max-sm:h-11"
      onClick={() => onOpen(!open)}
    >
      {!open && <HugeiconsIcon icon={Edit02Icon} strokeWidth={1.6} aria-hidden />}
      <span className={open ? undefined : "@max-md:sr-only"}>{label}</span>
    </Button>
  );
}
