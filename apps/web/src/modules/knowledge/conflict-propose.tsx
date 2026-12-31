import { FileValidationIcon } from "@hugeicons/core-free-icons";
import type { KnowledgeItem } from "@runelay/shared";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { ProposalEditor } from "./proposal-editor";

interface ConflictProposeProps {
  item: KnowledgeItem;
  body: string;
  disabled: boolean;
}

export function ConflictPropose({ item, body, disabled }: ConflictProposeProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      icon={FileValidationIcon}
      title={t("knowledge.propose")}
      contentClassName="sm:max-w-xl"
      bodyClassName={`${SENSITIVE_CLASS} text-[13px]`}
      trigger={
        <Button type="button" className="max-sm:h-11 max-sm:flex-1" disabled={disabled}>
          {t("knowledge.propose")}
        </Button>
      }
    >
      <ProposalEditor item={item} initialBody={body} />
    </Dialog>
  );
}
