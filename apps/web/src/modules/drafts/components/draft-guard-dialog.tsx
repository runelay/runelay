import { Button } from "@/components/ui/action/button";
import { Dialog } from "@/components/ui/overlay/dialog";
import type { DraftGuard } from "@/modules/drafts/hooks/use-draft-guard";

interface DraftGuardDialogProps {
  guard: DraftGuard;
  title: string;
  description: string;
  keepLabel: string;
  discardLabel: string;
}

export function DraftGuardDialog({ guard, title, description, keepLabel, discardLabel }: DraftGuardDialogProps) {
  const { asking, keep, discard } = guard;

  return (
    <Dialog
      open={asking}
      onOpenChange={(open) => {
        if (!open) keep();
      }}
      title={title}
      description={description}
      hideClose
      contentClassName="border-0 panel-lit sm:max-w-sm"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button variant="glass" autoFocus onClick={keep} className="h-11 sm:h-9">
          {keepLabel}
        </Button>
        <Button variant="destructive" onClick={discard} className="h-11 sm:h-9">
          {discardLabel}
        </Button>
      </div>
    </Dialog>
  );
}
