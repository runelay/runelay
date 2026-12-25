import { Link04Icon } from "@hugeicons/core-free-icons";
import type { ShareKind } from "@runelay/shared";
import { canShare } from "@runelay/shared/share-crypto";
import { useState } from "react";
import { IconAction } from "@/components/ui/action/icon-action";
import { useT } from "@/lib/i18n";
import { ImportLinkDialog } from "./import-link-dialog";

export function ImportLinkButton({ kind }: { kind: ShareKind }) {
  const t = useT();
  const [open, setOpen] = useState(false);

  if (!canShare()) return null;

  return (
    <div className="contents">
      <IconAction
        icon={Link04Icon}
        label={t("shares.import.action")}
        onClick={() => setOpen(true)}
        className="size-9 text-muted-foreground"
      />
      <ImportLinkDialog kind={kind} open={open} onOpenChange={setOpen} />
    </div>
  );
}
