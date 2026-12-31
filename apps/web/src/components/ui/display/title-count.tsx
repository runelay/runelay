import { formatNumber } from "@/lib/format";

interface TitleCountProps {
  value?: number;
  label: string;
}

export function TitleCount({ value, label }: TitleCountProps) {
  if (value === undefined) return null;

  return (
    <span className="text-[13px] text-muted-foreground tabular-nums">
      <span aria-hidden>{formatNumber(value)}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
