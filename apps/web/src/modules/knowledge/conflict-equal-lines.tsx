import { cn } from "@/lib/utils";

const CELL = "min-h-6 py-0.5 pr-3 pl-[2.625rem] text-muted-foreground";

export function ConflictEqualLines({ lines }: { lines: string[] }) {
  const text = lines.join("\n");
  return (
    <div className="grid sm:grid-cols-2">
      <div className={CELL}>{text}</div>
      <div aria-hidden className={cn(CELL, "hidden sm:block")}>
        {text}
      </div>
    </div>
  );
}
