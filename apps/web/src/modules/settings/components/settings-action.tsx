import type { ComponentProps } from "react";
import { Button } from "@/components/ui/action/button";
import { cn } from "@/lib/utils";

export function SettingsAction({ className, ...props }: ComponentProps<typeof Button>) {
  return (
    <Button
      variant="ghost"
      size="sm"
      {...props}
      className={cn("h-11 bg-foreground/[0.06] text-foreground sm:h-8", className)}
    />
  );
}
