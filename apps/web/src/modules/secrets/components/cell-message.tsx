import { cn } from "@/lib/utils";

interface CellMessageProps {
  text?: string;
  tone?: "error" | "warning";
}

export function CellMessage({ text, tone = "error" }: CellMessageProps) {
  if (!text) return null;
  return (
    <span
      role={tone === "error" ? "alert" : "status"}
      className={cn("mt-0.5 text-xs leading-4 text-pretty", tone === "error" ? "text-destructive" : "text-warning")}
    >
      {text}
    </span>
  );
}
