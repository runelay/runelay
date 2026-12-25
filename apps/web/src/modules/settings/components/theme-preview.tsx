import { cn } from "@/lib/utils";

interface ThemePreviewProps {
  mode: "light" | "dark";
  className?: string;
}

const ROWS = ["w-3/4", "w-1/2", "w-2/3"];

export function ThemePreview({ mode, className }: ThemePreviewProps) {
  return (
    <span aria-hidden className={cn(mode, "absolute inset-0 flex gap-1 bg-panel p-1.5 sm:p-2", className)}>
      <span className="flex w-1/4 flex-col gap-1.5 pt-1">
        <span className="size-2.5 rounded-full bg-foreground/70" />
        {ROWS.map((width) => (
          <span key={width} className={cn("h-1 rounded-full bg-foreground/15", width)} />
        ))}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5 rounded-md bg-background p-2 shadow-xs">
        <span className="h-1.5 w-1/2 rounded-full bg-foreground/70" />
        <span className="flex flex-1 flex-col justify-evenly rounded-sm bg-foreground/[0.07] px-1.5">
          <span className="h-1 w-4/5 rounded-full bg-foreground/20" />
          <span className="h-1 w-3/5 rounded-full bg-foreground/20" />
        </span>
      </span>
    </span>
  );
}
