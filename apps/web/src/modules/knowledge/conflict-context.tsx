import { UnfoldMoreIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { ConflictEqualLines } from "./conflict-equal-lines";

const VISIBLE = 2;
const FOLD_ABOVE = 8;

export function ConflictContext({ lines }: { lines: string[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  if (open || lines.length <= FOLD_ABOVE) return <ConflictEqualLines lines={lines} />;
  return (
    <div>
      <ConflictEqualLines lines={lines.slice(0, VISIBLE)} />
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="flex h-11 w-full rounded-none bg-muted/40 text-xs sm:h-7"
        onClick={() => setOpen(true)}
      >
        <HugeiconsIcon icon={UnfoldMoreIcon} strokeWidth={1.8} aria-hidden />
        {t("knowledge.showEqual", { count: lines.length - VISIBLE * 2 })}
      </Button>
      <ConflictEqualLines lines={lines.slice(-VISIBLE)} />
    </div>
  );
}
