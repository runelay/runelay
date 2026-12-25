import { cn } from "@/lib/utils";

interface CardPreviewLineProps {
  label: string;
  value: string;
  empty: string;
  className?: string;
}

export function CardPreviewLine({ label, value, empty, className }: CardPreviewLineProps) {
  return (
    <span className={cn("flex min-w-0 flex-col", className)}>
      <span className="text-[10px] leading-3.5 font-normal opacity-70">{label}</span>
      <span className={cn("truncate tabular-nums transition-opacity duration-150", !value && "opacity-45")}>
        {value || empty}
      </span>
    </span>
  );
}
