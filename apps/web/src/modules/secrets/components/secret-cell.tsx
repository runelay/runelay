import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SecretCellProps {
  label: ReactNode;
  htmlFor: string;
  action?: ReactNode;
  message?: ReactNode;
  invalid?: boolean;
  className?: string;
  children: ReactNode;
}

export function SecretCell({ label, htmlFor, action, message, invalid, className, children }: SecretCellProps) {
  return (
    <div
      data-invalid={invalid || undefined}
      className={cn(
        "group/cell relative transition-[background-color,box-shadow] duration-150 hover:bg-foreground/[0.025]",
        "has-[:is(input,textarea):focus]:bg-foreground/[0.045] has-[:is(input,textarea):focus]:shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--ring)_35%,transparent)]",
        "data-invalid:shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--destructive)_60%,transparent)]",
        className,
      )}
    >
      <label
        htmlFor={htmlFor}
        className={cn("flex min-h-15 cursor-text flex-col justify-center py-2 pl-3.5", action ? "pr-13" : "pr-3.5")}
      >
        <span className="text-xs leading-4 text-muted-foreground">{label}</span>
        {children}
        {message}
      </label>
      {action && <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2">{action}</div>}
    </div>
  );
}
