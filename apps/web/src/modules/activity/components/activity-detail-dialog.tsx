import { Dialog } from "@/components/ui/overlay/dialog";
import type { ActivityDetailRow } from "@/modules/activity/types/activity.types";

interface ActivityDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  rows: ActivityDetailRow[];
}

export function ActivityDetailDialog({ open, onOpenChange, title, rows }: ActivityDetailDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title}>
      <dl className="flex flex-col gap-0.5 rounded-lg bg-muted/50 p-1">
        {rows.map(({ label, value, hint }) => (
          <div key={label} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-1 px-3 py-2">
            <dt className="text-[12px] leading-5 text-muted-foreground">{label}</dt>
            <dd className="flex min-w-0 items-center text-[13px] leading-5 wrap-anywhere text-foreground">{value}</dd>
            {hint && <dd className="col-start-2 text-[12px] text-pretty text-muted-foreground">{hint}</dd>}
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
