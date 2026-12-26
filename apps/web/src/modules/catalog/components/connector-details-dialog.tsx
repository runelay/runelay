import { Button } from "@/components/ui/action/button";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";

interface ConnectorDetailsDialogProps {
  name: string;
  description: string;
  open: boolean;
  disabled: boolean;
  onOpenChange: (open: boolean) => void;
  onConnect: () => void;
}

export function ConnectorDetailsDialog({
  name,
  description,
  open,
  disabled,
  onOpenChange,
  onConnect,
}: ConnectorDetailsDialogProps) {
  const t = useT();

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={name} description={description}>
      <div className="flex justify-end">
        <Button disabled={disabled} onClick={onConnect}>
          {t("catalog.featured.connect")}
        </Button>
      </div>
    </Dialog>
  );
}
