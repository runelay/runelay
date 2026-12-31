import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ReactNode } from "react";
import { Tooltip } from "@/components/ui/overlay/tooltip";
import { cn } from "@/lib/utils";

interface FieldProps {
  as?: "label" | "div";
  label: string;
  hint?: ReactNode;
  info?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}

export function Field({ as: Root = "label", label, hint, info, error, className, children }: FieldProps) {
  return (
    <Root
      {...(Root === "div" && { role: "group", "aria-label": label })}
      className={cn("flex flex-col gap-1.5", className)}
    >
      {!info && <span className="text-[13px] font-medium">{label}</span>}
      {children}
      {info && (
        <span className="-order-1 flex items-center gap-1">
          <span className="text-[13px] font-medium">{label}</span>
          <Tooltip content={info} openOnTap>
            <button
              type="button"
              aria-label={info}
              className="flex size-4 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
            >
              <HugeiconsIcon icon={InformationCircleIcon} size={14} strokeWidth={1.5} />
            </button>
          </Tooltip>
        </span>
      )}
      {error ? (
        <span className="text-xs text-destructive">{error}</span>
      ) : (
        hint && <span className="text-xs text-muted-foreground">{hint}</span>
      )}
    </Root>
  );
}
