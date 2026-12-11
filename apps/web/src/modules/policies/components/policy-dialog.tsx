import type { PolicyView } from "@runelay/shared";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { PolicyForm } from "./policy-form";

interface PolicyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  policy?: PolicyView;
}

export function PolicyDialog({ open, onOpenChange, policy }: PolicyDialogProps) {
  const t = useT();

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={policy ? t("policies.form.editTitle", { name: policy.name }) : t("policies.form.createTitle")}
      description={policy ? t("policies.form.editDescription") : t("policies.form.createDescription")}
    >
      <PolicyForm policy={policy} onDone={() => onOpenChange(false)} />
    </Dialog>
  );
}
