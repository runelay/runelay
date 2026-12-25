import { Skeleton } from "@/components/ui/display/skeleton";
import { cn } from "@/lib/utils";

interface FieldBoneProps {
  label: string;
  hint?: string;
  className?: string;
}

export function FieldBone({ label, hint, className }: FieldBoneProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium">{label}</span>
      <Skeleton className={cn("h-9 rounded-lg bg-muted/60", className)} />
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );
}
