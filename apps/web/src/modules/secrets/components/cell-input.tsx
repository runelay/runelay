import type { ComponentProps } from "react";
import { IGNORED_BY_MANAGERS } from "@/components/ui/form/ignored-by-managers";
import { cn } from "@/lib/utils";

export function CellInput({ className, autoComplete = "off", ...props }: ComponentProps<"input">) {
  return (
    <input
      {...(autoComplete.startsWith("cc-") ? {} : IGNORED_BY_MANAGERS)}
      autoComplete={autoComplete}
      spellCheck={false}
      className={cn(
        "h-6 w-full min-w-0 bg-transparent text-base font-medium outline-none placeholder:font-normal placeholder:text-muted-foreground/60 md:text-sm",
        className,
      )}
      {...props}
    />
  );
}
